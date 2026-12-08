const { query, withTransaction } = require("../config/db");
const { AppError } = require("../middleware/errors");
const { supportedFormats } = require("../config/constants");
const { quarantineBookFiles } = require("./storageService");

const bookSelect = `
  SELECT
    b.*,
    IF(f.book_id IS NULL, 0, 1) AS favorite,
    p.location_type,
    p.location,
    p.percentage,
    p.current_chapter,
    p.updated_at AS progress_updated_at,
    h.last_read_at,
    h.first_read_at
  FROM books b
  LEFT JOIN favorites f ON f.book_id = b.id
  LEFT JOIN reading_progress p ON p.book_id = b.id
  LEFT JOIN reading_history h ON h.book_id = b.id
`;

function mapBook(row) {
  if (!row) return null;
  const format = row.format.toUpperCase();
  const extension = `.${format.toLowerCase()}`;
  return {
    id: Number(row.id),
    title: row.title,
    author: row.author,
    category: row.category,
    description: row.description || "",
    format,
    readingFormat:
      row.converted_filename && ["MOBI", "AZW", "AZW3"].includes(format) ? "EPUB" : format,
    kind: supportedFormats[extension]?.kind || "unknown",
    mimeType: row.mime_type,
    size: Number(row.file_size),
    originalFilename: row.original_filename,
    favorite: Boolean(row.favorite),
    coverUrl: row.cover_filename ? `/api/books/${row.id}/cover` : null,
    fileUrl: `/api/books/${row.id}/file`,
    downloadUrl: `/api/books/${row.id}/download`,
    progress: {
      locationType: row.location_type || "scroll",
      location: row.location || null,
      percentage: row.percentage == null ? 0 : Number(row.percentage),
      currentChapter: row.current_chapter || null,
      updatedAt: row.progress_updated_at || null,
    },
    lastReadAt: row.last_read_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function buildListQuery(filters) {
  const conditions = [];
  const params = [];

  if (filters.search) {
    const like = `%${filters.search}%`;
    conditions.push("(b.title LIKE ? OR b.author LIKE ? OR b.category LIKE ?)");
    params.push(like, like, like);
  }
  if (filters.category) {
    conditions.push("b.category = ?");
    params.push(filters.category);
  }
  if (filters.favorite) {
    conditions.push("f.book_id IS NOT NULL");
  }

  const sortMap = {
    recent: "COALESCE(h.last_read_at, p.updated_at, b.created_at) DESC, b.id DESC",
    added: "b.created_at DESC, b.id DESC",
    title: "b.title ASC, b.id ASC",
    progress: "COALESCE(p.percentage, 0) DESC, b.title ASC",
  };
  const orderBy = sortMap[filters.sort] || sortMap.recent;
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  return {
    sql: `${bookSelect} ${where} ORDER BY ${orderBy}`,
    params,
  };
}

async function listBooks(filters = {}) {
  const { sql, params } = buildListQuery(filters);
  const rows = await query(sql, params);
  return rows.map(mapBook);
}

async function getBookById(id, includePrivate = false) {
  const rows = await query(`${bookSelect} WHERE b.id = ? LIMIT 1`, [id]);
  if (!rows.length) return null;
  return includePrivate ? rows[0] : mapBook(rows[0]);
}

async function requireBook(id, includePrivate = false) {
  const book = await getBookById(id, includePrivate);
  if (!book) throw new AppError(404, "图书不存在。");
  return book;
}

async function createBookRecord(book) {
  try {
    const result = await query(
      `INSERT INTO books (
        title, author, category, description, format, original_filename,
        stored_filename, converted_filename, cover_filename, mime_type, file_size, file_hash
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        book.title,
        book.author,
        book.category,
        book.description,
        book.format,
        book.originalFilename,
        book.storedFilename,
        book.convertedFilename || null,
        book.coverFilename || null,
        book.mimeType,
        book.fileSize,
        book.fileHash,
      ],
    );
    return getBookById(result.insertId);
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      throw new AppError(409, "这本书已经存在于书架中。");
    }
    throw error;
  }
}

async function updateBookRecord(id, updates) {
  await requireBook(id, true);
  const fields = [];
  const params = [];
  for (const key of ["title", "author", "category", "description"]) {
    if (Object.prototype.hasOwnProperty.call(updates, key)) {
      fields.push(`${key} = ?`);
      params.push(updates[key]);
    }
  }
  if (!fields.length) throw new AppError(400, "没有可更新的图书字段。");
  params.push(id);
  await query(`UPDATE books SET ${fields.join(", ")} WHERE id = ?`, params);
  return getBookById(id);
}

async function deleteBookRecord(id) {
  const book = await requireBook(id, true);
  const quarantine = await quarantineBookFiles(book);
  try {
    await withTransaction(async (connection) => {
      const [result] = await connection.execute("DELETE FROM books WHERE id = ?", [id]);
      if (!result.affectedRows) throw new AppError(404, "图书不存在。");
    });
  } catch (error) {
    await quarantine.restore();
    throw error;
  }
  await quarantine.finalize().catch((error) => {
    console.error("Failed to finalize deleted book files:", error);
  });
}

async function bookStats() {
  const rows = await query(
    `SELECT
      COUNT(*) AS total,
      COUNT(DISTINCT category) AS categories,
      COALESCE(SUM(file_size), 0) AS total_bytes
    FROM books`,
  );
  return {
    total: Number(rows[0].total || 0),
    categories: Number(rows[0].categories || 0),
    totalBytes: Number(rows[0].total_bytes || 0),
  };
}

module.exports = {
  mapBook,
  listBooks,
  getBookById,
  requireBook,
  createBookRecord,
  updateBookRecord,
  deleteBookRecord,
  bookStats,
};
