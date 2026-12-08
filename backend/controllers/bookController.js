const fs = require("node:fs/promises");
const path = require("node:path");
const { AppError, asyncHandler } = require("../middleware/errors");
const {
  parsePositiveId,
  cleanString,
} = require("../middleware/validate");
const {
  extensionOf,
  sanitizeOriginalFilename,
  sha256File,
  validateBookFile,
  moveUploadedFile,
  saveCover,
  bookFilePath,
  coverFilePath,
  coversDir,
} = require("../services/storageService");
const { booksDir } = require("../config/env");
const { extractMetadata } = require("../services/metadataService");
const { convertToEpub } = require("../services/conversionService");
const {
  listBooks,
  getBookById,
  requireBook,
  createBookRecord,
  updateBookRecord,
  deleteBookRecord,
  bookStats,
} = require("../services/bookService");

const safeUploadError = (error) => ({
  message: error.message || "文件处理失败。",
  code: error.code || "UPLOAD_FAILED",
});

const getBooks = asyncHandler(async (req, res) => {
  const search = cleanString(req.query.search, { field: "搜索关键词", max: 100 }) || "";
  const category = cleanString(req.query.category, { field: "分类", max: 80 }) || "";
  const sortList = ["recent", "added", "title", "progress"];
  const sort = sortList.includes(req.query.sort) ? req.query.sort : "recent";
  const favorite = req.query.favorite === "true";
  const books = await listBooks({ search, category, sort, favorite });
  res.json({ books });
});

const getBook = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, "图书 ID");
  const book = await requireBook(id);
  res.json({ book });
});

const uploadBooks = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw new AppError(400, "请选择至少一个电子书文件。");

  const books = [];
  const errors = [];

  for (const file of files) {
    const originalFilename = sanitizeOriginalFilename(file.originalname);
    const extension = extensionOf(originalFilename);
    let stored = null;
    let coverFilename = null;
    let convertedFilename = null;

    try {
      const formatInfo = await validateBookFile(file.path, extension);
      const metadata = await extractMetadata(file.path, extension, originalFilename);
      const fileHash = await sha256File(file.path);
      stored = await moveUploadedFile(file.path, extension);
      coverFilename = await saveCover(metadata.coverBuffer, metadata.coverName);

      if ([".mobi", ".azw", ".azw3"].includes(extension)) {
        convertedFilename = await convertToEpub(
          stored.targetPath,
          path.basename(stored.storedFilename, extension),
        );
      }

      const book = await createBookRecord({
        title: metadata.title,
        author: metadata.author,
        category: metadata.category,
        description: metadata.description,
        format: formatInfo.format,
        originalFilename,
        storedFilename: stored.storedFilename,
        convertedFilename,
        coverFilename,
        mimeType: formatInfo.mimeType,
        fileSize: file.size,
        fileHash,
      });
      books.push(book);
    } catch (error) {
      if (stored?.targetPath) await fs.rm(stored.targetPath, { force: true }).catch(() => {});
      if (coverFilename) {
        await fs.rm(path.join(coversDir, coverFilename), { force: true }).catch(() => {});
      }
      if (convertedFilename) {
        await fs.rm(path.join(booksDir, convertedFilename), { force: true }).catch(() => {});
      }
      errors.push({
        filename: originalFilename,
        status: error.status || 500,
        ...safeUploadError(error),
      });
    } finally {
      await fs.rm(file.path, { force: true }).catch(() => {});
    }
  }

  if (!books.length) {
    const duplicateOnly = errors.length > 0 && errors.every((item) => item.status === 409);
    return res.status(duplicateOnly ? 409 : 400).json({
      error: {
        code: duplicateOnly ? "DUPLICATE_BOOK" : "UPLOAD_FAILED",
        message: duplicateOnly ? "所选电子书已全部存在于书架中。" : "电子书上传失败。",
        details: errors,
      },
      books: [],
      errors,
    });
  }

  return res.status(errors.length ? 207 : 201).json({ books, errors });
});

const updateBook = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, "图书 ID");
  const updates = {};

  if (Object.prototype.hasOwnProperty.call(req.body, "title")) {
    updates.title = cleanString(req.body.title, {
      field: "书名",
      required: true,
      max: 255,
    });
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "author")) {
    updates.author = cleanString(req.body.author, {
      field: "作者",
      required: true,
      max: 255,
    });
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "category")) {
    updates.category = cleanString(req.body.category, {
      field: "分类",
      required: true,
      max: 80,
    });
  }
  if (Object.prototype.hasOwnProperty.call(req.body, "description")) {
    updates.description =
      cleanString(req.body.description, { field: "简介", max: 5000 }) || "";
  }

  const book = await updateBookRecord(id, updates);
  res.json({ book });
});

const deleteBook = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, "图书 ID");
  await deleteBookRecord(id);
  res.status(204).end();
});

const getBookFile = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, "图书 ID");
  const book = await requireBook(id, true);
  const filePath = bookFilePath(book);
  const isConverted = Boolean(book.converted_filename);
  const mimeType = isConverted ? "application/epub+zip" : book.mime_type;
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Cache-Control", "private, max-age=3600");
  res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(book.original_filename)}`);
  res.sendFile(filePath, (error) => {
    if (error && !res.headersSent) {
      res.status(error.status || 404).json({
        error: {
          code: "FILE_NOT_FOUND",
          message: "图书文件不存在。",
        },
      });
    }
  });
});

const downloadBook = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, "图书 ID");
  const book = await requireBook(id, true);
  res.download(bookFilePath(book), book.original_filename);
});

const getBookCover = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, "图书 ID");
  const book = await requireBook(id, true);
  const filePath = coverFilePath(book);
  if (!filePath) throw new AppError(404, "这本书没有封面。");
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.sendFile(filePath, (error) => {
    if (error && !res.headersSent) res.status(404).end();
  });
});

const getBookText = asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, "图书 ID");
  const book = await requireBook(id, true);
  if (book.format !== "TXT") throw new AppError(400, "只有 TXT 图书可以读取纯文本内容。");
  const content = (await fs.readFile(bookFilePath(book), "utf8")).replace(/^\uFEFF/, "");
  res.type("text/plain; charset=utf-8").send(content);
});

const getStats = asyncHandler(async (_req, res) => {
  res.json({ stats: await bookStats() });
});

module.exports = {
  getBooks,
  getBook,
  uploadBooks,
  updateBook,
  deleteBook,
  getBookFile,
  downloadBook,
  getBookCover,
  getBookText,
  getStats,
};
