const { query, withTransaction } = require("../config/db");
const { asyncHandler } = require("../middleware/errors");
const {
  parsePositiveId,
  cleanString,
  parsePercentage,
  parseLocationType,
} = require("../middleware/validate");
const { requireBook } = require("../services/bookService");

function mapProgress(row, bookId) {
  return {
    bookId,
    locationType: row?.location_type || "scroll",
    location: row?.location || null,
    percentage: row?.percentage == null ? 0 : Number(row.percentage),
    currentChapter: row?.current_chapter || null,
    updatedAt: row?.updated_at || null,
  };
}

const getProgress = asyncHandler(async (req, res) => {
  const bookId = parsePositiveId(req.params.id, "图书 ID");
  await requireBook(bookId);
  const rows = await query("SELECT * FROM reading_progress WHERE book_id = ?", [bookId]);
  res.json({ progress: mapProgress(rows[0], bookId) });
});

const saveProgress = asyncHandler(async (req, res) => {
  const bookId = parsePositiveId(req.params.id, "图书 ID");
  await requireBook(bookId);
  const locationType = parseLocationType(req.body.locationType || "scroll");
  const percentage = parsePercentage(req.body.percentage);
  const currentChapter =
    cleanString(req.body.currentChapter, {
      field: "当前章节",
      max: 255,
    }) || null;
  const location = cleanString(req.body.location, {
    field: "阅读位置",
    max: 20_000,
  }) || null;

  await withTransaction(async (connection) => {
    await connection.execute(
      `INSERT INTO reading_progress
        (book_id, location_type, location, percentage, current_chapter)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         location_type = VALUES(location_type),
         location = VALUES(location),
         percentage = VALUES(percentage),
         current_chapter = VALUES(current_chapter),
         updated_at = CURRENT_TIMESTAMP`,
      [bookId, locationType, location, percentage, currentChapter],
    );
    await connection.execute(
      `INSERT INTO reading_history
        (book_id, last_chapter, last_percentage, first_read_at, last_read_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON DUPLICATE KEY UPDATE
         last_chapter = VALUES(last_chapter),
         last_percentage = VALUES(last_percentage),
         last_read_at = CURRENT_TIMESTAMP`,
      [bookId, currentChapter, percentage],
    );
  });

  const rows = await query("SELECT * FROM reading_progress WHERE book_id = ?", [bookId]);
  res.json({ progress: mapProgress(rows[0], bookId) });
});

module.exports = {
  getProgress,
  saveProgress,
};
