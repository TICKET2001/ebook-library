const fs = require("node:fs/promises");
const path = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { calibrePath, booksDir } = require("../config/env");

const execFileAsync = promisify(execFile);

function candidateCalibrePaths() {
  return [
    calibrePath,
    path.join(process.env.ProgramFiles || "C:\\Program Files", "Calibre2", "ebook-convert.exe"),
    path.join(
      process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)",
      "Calibre2",
      "ebook-convert.exe",
    ),
  ].filter(Boolean);
}

async function findCalibre() {
  for (const candidate of candidateCalibrePaths()) {
    try {
      await fs.access(candidate);
      return candidate;
    } catch {
      // Try the next known location.
    }
  }
  return null;
}

async function convertToEpub(sourcePath, baseName) {
  const executable = await findCalibre();
  if (!executable) return null;

  const convertedFilename = `${baseName}.converted.epub`;
  const targetPath = path.join(booksDir, convertedFilename);
  try {
    await execFileAsync(
      executable,
      [sourcePath, targetPath, "--disable-font-rescaling"],
      { timeout: 120_000, windowsHide: true, maxBuffer: 4 * 1024 * 1024 },
    );
    await fs.access(targetPath);
    return convertedFilename;
  } catch (error) {
    console.warn(`Calibre conversion failed: ${error.message}`);
    await fs.rm(targetPath, { force: true });
    return null;
  }
}

async function readingCapabilities() {
  const executable = await findCalibre();
  return {
    calibreAvailable: Boolean(executable),
    calibrePath: executable || null,
    mobiReader: "native-browser-parser",
    mobiUpgrade: executable ? "calibre-epub" : "native-browser-parser",
  };
}

module.exports = {
  findCalibre,
  convertToEpub,
  readingCapabilities,
};
