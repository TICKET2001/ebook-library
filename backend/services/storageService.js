const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { AppError } = require("../middleware/errors");
const { booksDir } = require("../config/env");
const { allowedExtensions, supportedFormats } = require("../config/constants");

const coversDir = path.join(booksDir, "covers");
const tempDir = path.join(booksDir, ".tmp");
const trashDir = path.join(booksDir, ".trash");

async function ensureStorageDirectories() {
  await Promise.all([
    fs.mkdir(booksDir, { recursive: true }),
    fs.mkdir(coversDir, { recursive: true }),
    fs.mkdir(tempDir, { recursive: true }),
    fs.mkdir(trashDir, { recursive: true }),
  ]);
}

function extensionOf(filename) {
  return path.extname(filename || "").toLowerCase();
}

function sanitizeOriginalFilename(filename) {
  let value = String(filename || "未命名文件");
  if (/[ÃÂåæçéè]/u.test(value)) {
    const repaired = Buffer.from(value, "latin1").toString("utf8");
    if (!repaired.includes("\uFFFD")) value = repaired;
  }
  value = path.basename(value).replace(/[\u0000-\u001F\u007F]/g, "").trim();
  return value.slice(0, 255) || "未命名文件";
}

function storedNameFor(extension) {
  return `${crypto.randomUUID()}${extension}`;
}

async function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const handle = await fs.open(filePath, "r");
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    let position = 0;
    while (true) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, position);
      if (!bytesRead) break;
      hash.update(buffer.subarray(0, bytesRead));
      position += bytesRead;
    }
  } finally {
    await handle.close();
  }
  return hash.digest("hex");
}

async function validateBookFile(filePath, extension) {
  if (!allowedExtensions.has(extension)) {
    throw new AppError(400, "不支持该电子书格式。", {
      extension,
      supported: [...allowedExtensions],
    });
  }

  const handle = await fs.open(filePath, "r");
  const header = Buffer.alloc(2048);
  let bytesRead;
  try {
    ({ bytesRead } = await handle.read(header, 0, header.length, 0));
  } finally {
    await handle.close();
  }
  const data = header.subarray(0, bytesRead);

  if (extension === ".pdf") {
    const marker = data.indexOf(Buffer.from("%PDF-"));
    if (marker < 0 || marker > 1024) {
      throw new AppError(400, "文件内容不是有效的 PDF。");
    }
  } else if (extension === ".epub") {
    if (data.length < 4 || data[0] !== 0x50 || data[1] !== 0x4b) {
      throw new AppError(400, "文件内容不是有效的 EPUB。");
    }
  } else if ([".mobi", ".azw", ".azw3"].includes(extension)) {
    const fileType = data.subarray(60, 68).toString("ascii");
    if (!fileType.startsWith("BOOKMOBI") && !fileType.startsWith("TEXtREAd")) {
      throw new AppError(400, "文件内容不是有效的 MOBI/AZW 电子书。");
    }
  } else if (extension === ".txt") {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(await fs.readFile(filePath));
    } catch {
      throw new AppError(400, "TXT 文件必须使用 UTF-8 编码。");
    }
  }

  return supportedFormats[extension];
}

async function moveUploadedFile(tempPath, extension) {
  const storedFilename = storedNameFor(extension);
  const targetPath = path.join(booksDir, storedFilename);
  try {
    await fs.rename(tempPath, targetPath);
  } catch (error) {
    if (error.code !== "EXDEV") throw error;
    await fs.copyFile(tempPath, targetPath);
    await fs.unlink(tempPath);
  }
  return { storedFilename, targetPath };
}

function normalizeCoverExtension(value) {
  const extension = extensionOf(value);
  if ([".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(extension)) return extension;
  return ".jpg";
}

async function saveCover(buffer, suggestedName = "cover.jpg") {
  if (!buffer || !buffer.length || buffer.length > 12 * 1024 * 1024) return null;
  const extension = normalizeCoverExtension(suggestedName);
  const filename = `cover-${crypto.randomUUID()}${extension}`;
  await fs.writeFile(path.join(coversDir, filename), buffer);
  return filename;
}

async function removeStoredFile(filename) {
  if (!filename || path.basename(filename) !== filename) return;
  await fs.rm(path.join(booksDir, filename), { force: true });
}

async function removeCoverFile(filename) {
  if (!filename || path.basename(filename) !== filename) return;
  await fs.rm(path.join(coversDir, filename), { force: true });
}

async function cleanupBookFiles(book) {
  await Promise.all([
    removeStoredFile(book.stored_filename),
    removeStoredFile(book.converted_filename),
    removeCoverFile(book.cover_filename),
  ]);
}

async function quarantineBookFiles(book) {
  const quarantineId = crypto.randomUUID();
  const quarantinePath = path.join(trashDir, quarantineId);
  await fs.mkdir(quarantinePath, { recursive: true });

  const files = [
    { name: book.stored_filename, sourceDir: booksDir },
    { name: book.converted_filename, sourceDir: booksDir },
    { name: book.cover_filename, sourceDir: coversDir },
  ].filter((item) => item.name && path.basename(item.name) === item.name);

  const moved = [];
  try {
    for (const item of files) {
      const source = path.join(item.sourceDir, item.name);
      try {
        await fs.access(source);
        const destination = path.join(quarantinePath, item.name);
        await fs.rename(source, destination);
        moved.push({ source, destination });
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
  } catch (error) {
    await restoreQuarantinedFiles(moved);
    throw error;
  }

  return {
    path: quarantinePath,
    finalize: async () => {
      await fs.rm(quarantinePath, { recursive: true, force: true });
    },
    restore: async () => {
      await restoreQuarantinedFiles(moved);
      await fs.rm(quarantinePath, { recursive: true, force: true });
    },
  };
}

async function restoreQuarantinedFiles(moved) {
  for (const item of [...moved].reverse()) {
    try {
      await fs.mkdir(path.dirname(item.source), { recursive: true });
      await fs.rename(item.destination, item.source);
    } catch (error) {
      console.error("Failed to restore quarantined file", error);
    }
  }
}

function bookFilePath(book) {
  return path.join(booksDir, book.converted_filename || book.stored_filename);
}

function coverFilePath(book) {
  return book.cover_filename ? path.join(coversDir, book.cover_filename) : null;
}

module.exports = {
  coversDir,
  tempDir,
  trashDir,
  ensureStorageDirectories,
  extensionOf,
  sanitizeOriginalFilename,
  sha256File,
  validateBookFile,
  moveUploadedFile,
  saveCover,
  cleanupBookFiles,
  quarantineBookFiles,
  bookFilePath,
  coverFilePath,
};
