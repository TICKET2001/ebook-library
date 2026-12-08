const fs = require("node:fs/promises");
const mysql = require("mysql2/promise");
const env = require("../config/env");

async function initializeDatabase() {
  const databaseName = env.db.database;
  if (!/^[A-Za-z0-9_]+$/.test(databaseName)) {
    throw new Error("DB_NAME 只能包含字母、数字和下划线。");
  }

  const schema = await fs.readFile(env.databaseSchemaPath, "utf8");
  const schemaWithoutDatabaseStatements = schema
    .replace(/CREATE DATABASE[\s\S]*?;\s*/i, "")
    .replace(/USE\s+[^;]+;\s*/i, "");

  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
    charset: "utf8mb4",
  });
  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${databaseName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    await connection.changeUser({ database: databaseName });
    await connection.query(schemaWithoutDatabaseStatements);
    const [tables] = await connection.query(
      `SELECT TABLE_NAME
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = ?
       ORDER BY TABLE_NAME`,
      [databaseName],
    );
    console.log(`Database ready: ${databaseName}`);
    console.log(`Tables: ${tables.map((row) => row.TABLE_NAME).join(", ")}`);
  } finally {
    await connection.end();
  }
}

initializeDatabase().catch((error) => {
  console.error(`Database initialization failed: ${error.message}`);
  process.exit(1);
});
