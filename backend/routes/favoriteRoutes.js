const express = require("express");
const favoriteController = require("../controllers/favoriteController");

const router = express.Router();

router.get("/", favoriteController.getFavorites);

module.exports = router;
