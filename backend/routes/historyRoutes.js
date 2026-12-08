const express = require("express");
const historyController = require("../controllers/historyController");

const router = express.Router();

router.get("/", historyController.getReadingHistory);

module.exports = router;
