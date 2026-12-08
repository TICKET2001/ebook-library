const express = require("express");
const bookController = require("../controllers/bookController");
const favoriteController = require("../controllers/favoriteController");
const progressController = require("../controllers/progressController");
const bookmarkController = require("../controllers/bookmarkController");
const { uploadBooks } = require("../middleware/upload");

const router = express.Router();

router.get("/", bookController.getBooks);
router.post("/", uploadBooks, bookController.uploadBooks);
router.get("/stats", bookController.getStats);
router.get("/:id", bookController.getBook);
router.patch("/:id", bookController.updateBook);
router.delete("/:id", bookController.deleteBook);
router.get("/:id/file", bookController.getBookFile);
router.get("/:id/download", bookController.downloadBook);
router.get("/:id/cover", bookController.getBookCover);
router.get("/:id/text", bookController.getBookText);

router.put("/:id/favorite", favoriteController.addFavorite);
router.delete("/:id/favorite", favoriteController.removeFavorite);

router.get("/:id/progress", progressController.getProgress);
router.put("/:id/progress", progressController.saveProgress);

router.get("/:id/bookmarks", bookmarkController.getBookmarks);
router.post("/:id/bookmarks", bookmarkController.addBookmark);

module.exports = router;
