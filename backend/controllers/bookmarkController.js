const { query } = require("../config/db");
const { AppError, asyncHandler } = require("../middleware/errors");
const {
  parsePositiveId,
  cleanString,
  parsePercentage,
  parseLocationType,
} = require("../middleware/validate");
const { requireBook } = require("../services/bookService");

function mapBookmark(row) {
  return {
    id: Number(row.id),
    bookId: Number(row.book_id),
    locationType: row.location_type,
    location: row.location || null,
    percentage: Number(row.percentage),
    chapter: row.chapter || "",
    excerpt: row.excerpt || "",
    createdAt: row.created_at,
  };
}

const getBookmarks = asyncHandler(async (req, res) => {
  const bookId = parsePositiveId(req.params.id, "图书 ID");
  await requireBook(bookId);
  const rows = await query(
    `SELECT * FROM bookmarks
     WHERE book_id = ?
     ORDER BY created_at DESC, id DESC`,
    [bookId],
  );
  res.json({ bookmarks: rows.map(mapBookmark) });
});

const addBookmark = asyncHandler(async (req, res) => {
  const bookId = parsePositiveId(req.params.id, "图书 ID");
  await requireBook(bookId);
  const locationType = parseLocationType(req.body.locationType || "scroll");
  const location = cleanString(req.body.location, {
    field: "书签位置",
    required: true,
    max: 20_000,
  });
  const percentage = parsePercentage(req.body.percentage);
  const chapter = cleanString(req.body.chapter, { field: "章节", max: 255 }) || "";
  const excerpt = cleanString(req.body.excerpt, { field: "摘录", max: 500 }) || "";

  const result = await query(
    `INSERT INTO bookmarks
      (book_id, location_type, location, percentage, chapter, excerpt)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [bookId, locationType, location, percentage, chapter, excerpt],
  );
  const rows = await query("SELECT * FROM bookmarks WHERE id = ?", [result.insertId]);
  res.status(201).json({ bookmark: mapBookmark(rows[0]) });
});

const deleteBookmark = asyncHandler(async (req, res) => {
  const bookmarkId = parsePositiveId(req.params.id, "书签 ID");
  const result = await query("DELETE FROM bookmarks WHERE id = ?", [bookmarkId]);
  if (!result.affectedRows) throw new AppError(404, "书签不存在。");
  res.status(204).end();
});

module.exports = {
  getBookmarks,
  addBookmark,
  deleteBookmark,
};
