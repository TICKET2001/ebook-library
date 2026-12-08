const express = require("express");
const { asyncHandler } = require("../middleware/errors");
const { pingDatabase } = require("../config/db");
const { readingCapabilities } = require("../services/conversionService");

const router = express.Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    await pingDatabase();
    const capabilities = await readingCapabilities();
    res.json({
      status: "ok",
      database: "connected",
      serverTime: new Date().toISOString(),
      capabilities,
    });
  }),
);

module.exports = router;
