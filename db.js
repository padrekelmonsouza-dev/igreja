import mysql from "mysql2/promise";

const databaseUrl = process.env.DATABASE_URL || "";

const pool = databaseUrl
  ? mysql.createPool({
      uri: databaseUrl,
      charset: "utf8mb4",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
    })
  : null;

export const isDbConfigured = Boolean(pool);

export async function runSqlScript(sql) {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL não configurada.");
  }
  const conn = await mysql.createConnection({
    uri: databaseUrl,
    charset: "utf8mb4",
    multipleStatements: true,
  });
  try {
    await conn.query(sql);
  } finally {
    await conn.end();
  }
}

if (pool) {
  pool
    .query("SELECT 1")
    .then(() => console.log("[db] Connected to MySQL"))
    .catch((err) => console.error("[db] Connection error:", err.message || err));
} else {
  console.warn("[db] DATABASE_URL não definida — modo fallback público ativo até vincular o MySQL.");
}

export default pool;
