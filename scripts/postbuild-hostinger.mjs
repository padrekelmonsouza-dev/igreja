/**
 * Pós-build para Hostinger (hospedagem Apache + PHP 8 + Auto-Deploy GitHub):
 * 1. Garante api/.htaccess, uploads/.htaccess e database/*.sql dentro de dist/.
 * 2. Se DATABASE_URL ou DB_NAME/DB_USER estiverem definidas nas variáveis de ambiente
 *    do build da Hostinger, gera automaticamente dist/api/config.php (nunca vai pro Git).
 */
import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");

mkdirSync(join(dist, "uploads"), { recursive: true });
mkdirSync(join(dist, "api", "database"), { recursive: true });

if (existsSync(join(root, "public", "uploads", ".htaccess"))) {
  cpSync(join(root, "public", "uploads", ".htaccess"), join(dist, "uploads", ".htaccess"));
}
if (existsSync(join(root, "database"))) {
  cpSync(join(root, "database"), join(dist, "api", "database"), { recursive: true });
}

function phpSingleQuote(val) {
  return `'${String(val ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'")}'`;
}

function extractDbConfigFromEnv() {
  const dbUrl = (process.env.DATABASE_URL || "").trim();
  if (dbUrl) {
    try {
      const parsed = new URL(dbUrl);
      const dbName = decodeURIComponent(parsed.pathname.replace(/^\//, ""));
      if (parsed.hostname && dbName) {
        return {
          source: "DATABASE_URL",
          db_host: parsed.hostname,
          db_port: parsed.port || "3306",
          db_name: dbName,
          db_user: decodeURIComponent(parsed.username || ""),
          db_pass: decodeURIComponent(parsed.password || ""),
        };
      }
    } catch (err) {
      console.warn("[postbuild] DATABASE_URL inválida, ignorando:", err?.message || err);
    }
  }

  const dbName = (process.env.DB_NAME || process.env.MYSQL_DATABASE || "").trim();
  const dbUser = (process.env.DB_USER || process.env.MYSQL_USER || "").trim();
  if (dbName && dbUser) {
    return {
      source: "DB_NAME/DB_USER",
      db_host: (process.env.DB_HOST || process.env.MYSQL_HOST || "127.0.0.1").trim(),
      db_port: (process.env.DB_PORT || process.env.MYSQL_PORT || "3306").trim(),
      db_name: dbName,
      db_user: dbUser,
      db_pass: process.env.DB_PASS ?? process.env.DB_PASSWORD ?? process.env.MYSQL_PASSWORD ?? "",
    };
  }

  return null;
}

const envDb = extractDbConfigFromEnv();
if (envDb) {
  const configPhp = `<?php
// Gerado automaticamente durante o build na Hostinger a partir de ${envDb.source}
return [
    'db_host' => ${phpSingleQuote(envDb.db_host)},
    'db_port' => ${phpSingleQuote(envDb.db_port)},
    'db_name' => ${phpSingleQuote(envDb.db_name)},
    'db_user' => ${phpSingleQuote(envDb.db_user)},
    'db_pass' => ${phpSingleQuote(envDb.db_pass)},
    'cookie_secure' => (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https'),
];
`;
  writeFileSync(join(dist, "api", "config.php"), configPhp, "utf8");
  console.log(`[postbuild] dist/api/config.php gerado automaticamente via ${envDb.source}.`);
}

console.log("[postbuild] Pacote dist/ preparado para Hostinger (SPA + PHP 8 API + MySQL SQL).");
