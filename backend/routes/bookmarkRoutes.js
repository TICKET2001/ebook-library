const express = require("express");
const bookmarkController = require("../controllers/bookmarkController");

const router = express.Router();

router.delete("/:id", bookmarkController.deleteBookmark);

module.exports = router;
