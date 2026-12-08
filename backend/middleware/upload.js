const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const multer = require("multer");
const { AppError } = require("./errors");
const { tempDir } = require("../services/storageService");
const { allowedExtensions } = require("../config/constants");
const { uploadMaxBytes } = require("../config/env");

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, tempDir),
  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: {
    files: 10,
    fileSize: uploadMaxBytes,
    fields: 10,
  },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    if (!allowedExtensions.has(extension)) {
      return callback(
        new AppError(400, `不支持 ${extension || "未知"} 格式，请上传 EPUB、PDF、MOBI、AZW、AZW3 或 TXT。`),
      );
    }
    return callback(null, true);
  },
});

const multipleFiles = upload.array("files", 10);

function uploadBooks(req, res, next) {
  multipleFiles(req, res, async (error) => {
    if (!error) return next();
    await Promise.all(
      (req.files || []).map((file) => fs.rm(file.path, { force: true }).catch(() => {})),
    );
    return next(error);
  });
}

module.exports = {
  uploadBooks,
};
