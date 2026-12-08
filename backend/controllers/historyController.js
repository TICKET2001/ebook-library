const { query } = require("../config/db");
const { asyncHandler } = require("../middleware/errors");
const { mapBook } = require("../services/bookService");

const getReadingHistory = asyncHandler(async (_req, res) => {
  const rows = await query(`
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
    FROM reading_history h
    INNER JOIN books b ON b.id = h.book_id
    LEFT JOIN favorites f ON f.book_id = b.id
    LEFT JOIN reading_progress p ON p.book_id = b.id
    ORDER BY h.last_read_at DESC, h.id DESC
    LIMIT 100
  `);
  res.json({ history: rows.map(mapBook) });
});

module.exports = {
  getReadingHistory,
};
