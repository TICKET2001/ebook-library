const express = require("express");
const wikiController = require("../controllers/wikiController");

const router = express.Router();

router.get("/search", wikiController.search);
router.get("/page", wikiController.getPage);

module.exports = router;
