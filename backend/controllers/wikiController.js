const { asyncHandler } = require("../middleware/errors");
const { AppError } = require("../middleware/errors");
const { cleanString } = require("../middleware/validate");
const { searchWikipedia, getWikipediaPage } = require("../services/wikiService");

function parseLanguage(value) {
  const lang = value || "zh";
  if (!["zh", "en"].includes(lang)) throw new AppError(400, "仅支持中文（zh）和英文（en）检索。");
  return lang;
}

const search = asyncHandler(async (req, res) => {
  const query = cleanString(req.query.q, {
    field: "查询关键词",
    required: true,
    max: 200,
  });
  const lang = parseLanguage(req.query.lang);
  const data = await searchWikipedia(query, lang);
  res.json(data);
});

const getPage = asyncHandler(async (req, res) => {
  const title = cleanString(req.query.title, {
    field: "条目名称",
    required: true,
    max: 255,
  });
  const lang = parseLanguage(req.query.lang);
  const page = await getWikipediaPage(title, lang);
  res.json({ page });
});

module.exports = {
  search,
  getPage,
};
