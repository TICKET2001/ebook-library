const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const AdmZip = require("adm-zip");
const { XMLParser } = require("fast-xml-parser");
const { tempDir } = require("./storageService");

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
});

function textValue(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return textValue(value[0]);
  if (typeof value === "object") {
    return textValue(value["#text"] ?? value.text ?? value._);
  }
  return "";
}

function findKey(value, key, visited = new Set()) {
  if (!value || typeof value !== "object" || visited.has(value)) return undefined;
  visited.add(value);
  if (Object.prototype.hasOwnProperty.call(value, key)) return value[key];
  for (const child of Object.values(value)) {
    const found = findKey(child, key, visited);
    if (found !== undefined) return found;
  }
  return undefined;
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  return value == null ? [] : [value];
}

function cleanText(value, maxLength = 5000) {
  return textValue(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function fallbackTitle(filename) {
  return cleanText(
    path.basename(filename, path.extname(filename)).replace(/[_]+/g, " ").trim() || "未命名图书",
    255,
  );
}

function normalizeMetadata(metadata, originalFilename) {
  return {
    title: cleanText(metadata.title, 255) || fallbackTitle(originalFilename),
    author: cleanText(metadata.author, 255) || "未知作者",
    category: cleanText(metadata.category, 80) || "未分类",
    description: cleanText(metadata.description, 5000),
    coverBuffer: metadata.coverBuffer || null,
    coverName: metadata.coverName || null,
  };
}

function resolveZipPath(baseFile, href) {
  return path.posix.normalize(path.posix.join(path.posix.dirname(baseFile), decodeURIComponent(href)));
}

async function extractEpubMetadata(filePath, originalFilename) {
  const zip = new AdmZip(filePath);
  const containerEntry = zip.getEntry("META-INF/container.xml");
  if (!containerEntry) {
    throw new Error("EPUB 缺少 META-INF/container.xml。");
  }

  const container = xmlParser.parse(containerEntry.getData().toString("utf8"));
  const rootfile = findKey(container, "rootfile");
  const opfPath = rootfile?.["@_full-path"] || rootfile?.["@_fullpath"];
  if (!opfPath) throw new Error("EPUB 缺少内容清单路径。");

  const opfEntry = zip.getEntry(opfPath);
  if (!opfEntry) throw new Error("EPUB 内容清单不存在。");

  const opf = xmlParser.parse(opfEntry.getData().toString("utf8"));
  const metadata = findKey(opf, "metadata") || {};
  const manifest = findKey(opf, "manifest") || {};
  const manifestItems = asArray(manifest.item);
  const metaItems = asArray(metadata.meta);

  const coverId = metaItems.find((item) => item?.["@_name"] === "cover")?.["@_content"];
  const coverItem =
    manifestItems.find((item) => item?.["@_id"] === coverId) ||
    manifestItems.find((item) => String(item?.["@_properties"] || "").includes("cover-image"));

  let coverBuffer = null;
  let coverName = null;
  if (coverItem?.["@_href"]) {
    const coverPath = resolveZipPath(opfPath, coverItem["@_href"]);
    const coverEntry = zip.getEntry(coverPath);
    if (coverEntry) {
      coverBuffer = coverEntry.getData();
      coverName = coverPath;
    }
  }

  const creator = findKey(opf, "creator");
  return normalizeMetadata(
    {
      title: findKey(opf, "title"),
      author: asArray(creator).map(textValue).filter(Boolean).join("、"),
      category: asArray(findKey(opf, "subject")).map(textValue).filter(Boolean)[0],
      description: findKey(opf, "description"),
      coverBuffer,
      coverName,
    },
    originalFilename,
  );
}

async function extractPdfMetadata(filePath, originalFilename) {
  let pdf;
  try {
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const data = new Uint8Array(await fs.readFile(filePath));
    const loadingTask = pdfjs.getDocument({
      data,
      isEvalSupported: false,
      useWorkerFetch: false,
    });
    pdf = await loadingTask.promise;
    const result = await pdf.getMetadata();
    const info = result?.info || {};
    return normalizeMetadata(
      {
        title: info.Title,
        author: info.Author,
        description: info.Subject,
      },
      originalFilename,
    );
  } catch {
    return normalizeMetadata({}, originalFilename);
  } finally {
    await pdf?.destroy();
  }
}

async function extractTxtMetadata(filePath, originalFilename) {
  const content = (await fs.readFile(filePath, "utf8")).replace(/^\uFEFF/, "");
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const possibleTitle = lines[0]?.length <= 120 ? lines[0] : "";
  const possibleAuthor =
    lines[1]?.length <= 100 &&
    !/[。！？!?]$/.test(lines[1]) &&
    /(作者|著|编著|译|by\b)/i.test(lines[1])
      ? lines[1]
      : "";
  return normalizeMetadata(
    {
      title: possibleTitle,
      author: possibleAuthor,
      description: lines.slice(possibleAuthor ? 2 : 1, 7).join(" "),
    },
    originalFilename,
  );
}

async function extractMobiMetadata(filePath, originalFilename, extension) {
  const parserModule = await import("@lingo-reader/mobi-parser");
  const resourceDir = path.join(tempDir, `mobi-resources-${crypto.randomUUID()}`);
  let parser;
  try {
    if (extension === ".azw3") {
      parser = await parserModule.initKf8File(filePath, resourceDir);
    } else {
      try {
        parser = await parserModule.initKf8File(filePath, resourceDir);
      } catch {
        parser = await parserModule.initMobiFile(filePath, resourceDir);
      }
    }
    const metadata = parser.getMetadata();
    return normalizeMetadata(
      {
        title: metadata?.title,
        author: asArray(metadata?.author).map(textValue).filter(Boolean).join("、"),
        description: metadata?.description,
        category: asArray(metadata?.subject).map(textValue).filter(Boolean)[0],
      },
      originalFilename,
    );
  } finally {
    parser?.destroy?.();
    await fs.rm(resourceDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function extractMetadata(filePath, extension, originalFilename) {
  if (extension === ".epub") return extractEpubMetadata(filePath, originalFilename);
  if (extension === ".pdf") return extractPdfMetadata(filePath, originalFilename);
  if (extension === ".txt") return extractTxtMetadata(filePath, originalFilename);
  if ([".mobi", ".azw", ".azw3"].includes(extension)) {
    try {
      return await extractMobiMetadata(filePath, originalFilename, extension);
    } catch (error) {
      console.warn(`MOBI metadata extraction failed for ${originalFilename}:`, error.message);
      return normalizeMetadata({}, originalFilename);
    }
  }
  return normalizeMetadata({}, originalFilename);
}

module.exports = {
  extractMetadata,
  normalizeMetadata,
  cleanText,
};
