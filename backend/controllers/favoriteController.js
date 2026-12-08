const { query } = require("../config/db");
const { asyncHandler } = require("../middleware/errors");
const { parsePositiveId } = require("../middleware/validate");
const { listBooks, requireBook } = require("../services/bookService");

const addFavorite = asyncHandler(async (req, res) => {
  const bookId = parsePositiveId(req.params.id, "图书 ID");
  await requireBook(bookId);
  await query("INSERT IGNORE INTO favorites (book_id) VALUES (?)", [bookId]);
  res.status(201).json({ favorite: true, bookId });
});

const removeFavorite = asyncHandler(async (req, res) => {
  const bookId = parsePositiveId(req.params.id, "图书 ID");
  await requireBook(bookId);
  await query("DELETE FROM favorites WHERE book_id = ?", [bookId]);
  res.json({ favorite: false, bookId });
});

const getFavorites = asyncHandler(async (_req, res) => {
  const books = await listBooks({ favorite: true, sort: "recent" });
  res.json({ books });
});

module.exports = {
  addFavorite,
  removeFavorite,
  getFavorites,
};
