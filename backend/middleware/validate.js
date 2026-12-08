const { AppError } = require("./errors");

function parsePositiveId(value, label = "ID") {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError(400, `${label} 必须是正整数。`);
  }
  return id;
}

function cleanString(value, { field, required = false, max = 255, min = 0 }) {
  if (value == null) {
    if (required) throw new AppError(400, `${field}不能为空。`);
    return undefined;
  }
  if (typeof value !== "string") throw new AppError(400, `${field}格式不正确。`);
  const cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  if (required && !cleaned) throw new AppError(400, `${field}不能为空。`);
  if (cleaned.length < min) throw new AppError(400, `${field}至少需要 ${min} 个字符。`);
  if (cleaned.length > max) throw new AppError(400, `${field}不能超过 ${max} 个字符。`);
  return cleaned;
}

function parsePercentage(value) {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number) || number < 0 || number > 100) {
    throw new AppError(400, "阅读进度必须在 0 到 100 之间。");
  }
  return Math.round(number * 100) / 100;
}

function parseLocationType(value) {
  const allowed = ["scroll", "epub_cfi", "mobi_scroll", "pdf_scroll"];
  if (!allowed.includes(value)) throw new AppError(400, "阅读位置类型无效。");
  return value;
}

module.exports = {
  parsePositiveId,
  cleanString,
  parsePercentage,
  parseLocationType,
};
