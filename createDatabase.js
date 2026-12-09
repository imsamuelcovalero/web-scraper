const mysql = require('mysql2/promise');
require('dotenv').config();

async function createDatabase({ env = process.env, driver = mysql } = {}) {
  const database = env.MYSQL_DB || 'web-scraper-db';
  const connection = await driver.createConnection({
    host: env.MYSQL_HOST || 'localhost',
    port: Number(env.MYSQL_PORT || 3306),
    user: env.MYSQL_USER || 'root',
    password: env.MYSQL_PASSWORD,
  });
  try {
    await connection.query(`CREATE DATABASE IF NOT EXISTS ${mysql.escapeId(database)}`);
  } finally {
    await connection.end();
  }
}

module.exports = createDatabase;
if (require.main === module) createDatabase().catch((error) => { console.error(error.message); process.exitCode = 1; });
