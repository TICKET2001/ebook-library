const supportedFormats = {
  ".epub": {
    format: "EPUB",
    mimeType: "application/epub+zip",
    kind: "epub",
  },
  ".pdf": {
    format: "PDF",
    mimeType: "application/pdf",
    kind: "pdf",
  },
  ".mobi": {
    format: "MOBI",
    mimeType: "application/x-mobipocket-ebook",
    kind: "mobi",
  },
  ".azw": {
    format: "AZW",
    mimeType: "application/vnd.amazon.ebook",
    kind: "mobi",
  },
  ".azw3": {
    format: "AZW3",
    mimeType: "application/vnd.amazon.ebook",
    kind: "kf8",
  },
  ".txt": {
    format: "TXT",
    mimeType: "text/plain; charset=utf-8",
    kind: "txt",
  },
};

const allowedExtensions = new Set(Object.keys(supportedFormats));
const allowedCategories = [
  "未分类",
  "文学",
  "小说",
  "历史",
  "科学",
  "设计",
  "哲学",
  "传记",
  "技术",
  "其他",
];

module.exports = {
  supportedFormats,
  allowedExtensions,
  allowedCategories,
};
