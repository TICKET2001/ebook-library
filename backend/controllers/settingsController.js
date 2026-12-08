const { query } = require("../config/db");
const { asyncHandler } = require("../middleware/errors");
const { AppError } = require("../middleware/errors");

const themes = new Set(["paper", "sepia", "night", "mist"]);
const fonts = new Set(["serif", "sans", "kai"]);
const hexColor = /^#[0-9a-f]{6}$/i;

function mapSettings(row) {
  return {
    theme: row?.theme || "paper",
    fontFamily: row?.font_family || "serif",
    fontSize: Number(row?.font_size || 19),
    lineHeight: Number(row?.line_height || 1.9),
    pageWidth: Number(row?.page_width || 760),
    textColor: row?.text_color || "#2d332f",
    backgroundColor: row?.background_color || "#f5f1e7",
    updatedAt: row?.updated_at || null,
  };
}

function validateSettings(body) {
  if (!themes.has(body.theme)) throw new AppError(400, "阅读主题无效。");
  if (!fonts.has(body.fontFamily)) throw new AppError(400, "阅读字体无效。");

  const fontSize = Number(body.fontSize);
  if (!Number.isInteger(fontSize) || fontSize < 16 || fontSize > 30) {
    throw new AppError(400, "字号必须在 16 到 30 之间。");
  }
  const lineHeight = Number(body.lineHeight);
  if (!Number.isFinite(lineHeight) || lineHeight < 1.2 || lineHeight > 2.8) {
    throw new AppError(400, "行间距必须在 1.2 到 2.8 之间。");
  }
  const pageWidth = Number(body.pageWidth);
  if (!Number.isInteger(pageWidth) || pageWidth < 560 || pageWidth > 1100) {
    throw new AppError(400, "页面宽度必须在 560 到 1100 之间。");
  }
  if (!hexColor.test(body.textColor || "")) throw new AppError(400, "文字颜色格式无效。");
  if (!hexColor.test(body.backgroundColor || "")) {
    throw new AppError(400, "背景颜色格式无效。");
  }

  return {
    theme: body.theme,
    fontFamily: body.fontFamily,
    fontSize,
    lineHeight: Math.round(lineHeight * 10) / 10,
    pageWidth,
    textColor: body.textColor,
    backgroundColor: body.backgroundColor,
  };
}

const getSettings = asyncHandler(async (_req, res) => {
  const rows = await query("SELECT * FROM reading_settings WHERE id = 1");
  res.json({ settings: mapSettings(rows[0]) });
});

const saveSettings = asyncHandler(async (req, res) => {
  const settings = validateSettings(req.body);
  await query(
    `INSERT INTO reading_settings
      (id, theme, font_family, font_size, line_height, page_width, text_color, background_color)
     VALUES (1, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       theme = VALUES(theme),
       font_family = VALUES(font_family),
       font_size = VALUES(font_size),
       line_height = VALUES(line_height),
       page_width = VALUES(page_width),
       text_color = VALUES(text_color),
       background_color = VALUES(background_color),
       updated_at = CURRENT_TIMESTAMP`,
    [
      settings.theme,
      settings.fontFamily,
      settings.fontSize,
      settings.lineHeight,
      settings.pageWidth,
      settings.textColor,
      settings.backgroundColor,
    ],
  );
  const rows = await query("SELECT * FROM reading_settings WHERE id = 1");
  res.json({ settings: mapSettings(rows[0]) });
});

module.exports = {
  getSettings,
  saveSettings,
};
