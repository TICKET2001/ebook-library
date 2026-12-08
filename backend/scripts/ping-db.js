const { pingDatabase, closePool } = require("../config/db");

pingDatabase()
  .then(() => {
    console.log("DATABASE_OK");
  })
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
  });
