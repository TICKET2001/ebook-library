const path = require("node:path");
const fs = require("node:fs");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const env = require("./config/env");
const { pingDatabase, closePool } = require("./config/db");
const { ensureStorageDirectories } = require("./services/storageService");
const { notFoundHandler, errorHandler } = require("./middleware/errors");
const bookRoutes = require("./routes/bookRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const historyRoutes = require("./routes/historyRoutes");
const settingsRoutes = require("./routes/settingsRoutes");
const bookmarkRoutes = require("./routes/bookmarkRoutes");
const wikiRoutes = require("./routes/wikiRoutes");
const healthRoutes = require("./routes/healthRoutes");

const app = express();

app.disable("x-powered-by");
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "blob:"],
        styleSrc: ["'self'", "'unsafe-inline'", "blob:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        fontSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'", "blob:"],
        frameSrc: ["'self'", "data:", "blob:"],
        childSrc: ["'self'", "data:", "blob:"],
        objectSrc: ["'self'", "data:", "blob:"],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));

app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.get("/vendor/epub.min.js", (_req, res) => {
  res.sendFile(path.join(env.backendRoot, "node_modules", "epubjs", "dist", "epub.min.js"));
});
app.get("/vendor/jszip.min.js", (_req, res) => {
  res.sendFile(path.join(env.backendRoot, "node_modules", "jszip", "dist", "jszip.min.js"));
});
app.get("/vendor/pdf.mjs", (_req, res) => {
  res.sendFile(path.join(env.backendRoot, "node_modules", "pdfjs-dist", "build", "pdf.mjs"));
});
app.get("/vendor/pdf.worker.mjs", (_req, res) => {
  res.sendFile(
    path.join(env.backendRoot, "node_modules", "pdfjs-dist", "build", "pdf.worker.mjs"),
  );
});
app.use("/api/books", bookRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/history", historyRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/bookmarks", bookmarkRoutes);
app.use("/api/wiki", wikiRoutes);
app.use("/api/health", healthRoutes);

app.use(
  express.static(env.frontendDir, {
    index: "index.html",
    maxAge: 0,
    setHeaders: (res, filePath) => {
      if (filePath.endsWith(".html")) res.setHeader("Cache-Control", "no-cache");
    },
  }),
);

app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(env.frontendDir, "index.html"));
});

app.use(notFoundHandler);
app.use(errorHandler);

let server;

async function start() {
  await ensureStorageDirectories();
  await pingDatabase();
  if (!fs.existsSync(env.databaseSchemaPath)) {
    throw new Error("database/schema.sql 不存在，请先运行 setup.bat。");
  }

  server = app.listen(env.port, env.host, () => {
    console.log(`Folio is running at http://${env.host}:${env.port}`);
  });
}

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await closePool();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

if (require.main === module) {
  start().catch((error) => {
    console.error("Folio failed to start:", error);
    closePool().finally(() => process.exit(1));
  });
}

module.exports = {
  app,
  start,
};
