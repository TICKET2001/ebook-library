const path = require("node:path");
const dotenv = require("dotenv");

const backendRoot = path.resolve(__dirname, "..");
const projectRoot = path.resolve(backendRoot, "..");

dotenv.config({ path: path.join(projectRoot, ".env") });
dotenv.config({ path: path.join(backendRoot, ".env") });

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const uploadMaxBytes = positiveInteger(process.env.UPLOAD_MAX_BYTES, 50 * 1024 * 1024);

module.exports = {
  projectRoot,
  backendRoot,
  frontendDir: path.join(projectRoot, "frontend"),
  databaseSchemaPath: path.join(projectRoot, "database", "schema.sql"),
  booksDir: path.resolve(process.env.BOOKS_DIR || path.join(projectRoot, "books")),
  logsDir: path.resolve(process.env.LOGS_DIR || path.join(projectRoot, "logs")),
  runtimeDir: path.resolve(process.env.RUNTIME_DIR || path.join(projectRoot, ".runtime")),
  port: positiveInteger(process.env.PORT, 3000),
  host: process.env.HOST || "127.0.0.1",
  nodeEnv: process.env.NODE_ENV || "development",
  db: {
    host: process.env.DB_HOST || "127.0.0.1",
    port: positiveInteger(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "ebook_library",
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: "utf8mb4",
    decimalNumbers: true,
    dateStrings: true,
  },
  uploadMaxBytes,
  calibrePath: process.env.CALIBRE_PATH || "",
  wikiProxy: process.env.WIKI_PROXY || process.env.HTTPS_PROXY || process.env.HTTP_PROXY || "",
};
