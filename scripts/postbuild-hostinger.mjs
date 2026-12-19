/**
 * Pós-build para Hostinger (hospedagem Apache + PHP 8 + Auto-Deploy GitHub):
 * Garante api/.htaccess, uploads/.htaccess e database/*.sql dentro de dist/.
 * A configuração do banco é persistida fora de public_html (.theotokos-storage/config.php)
 * pelo /api/setup.php ou lida em runtime via DB_NAME/DB_USER ou DATABASE_URL.
 */
import { cpSync, existsSync, mkdirSync } from "node:fs";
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

console.log("[postbuild] Pacote dist/ preparado para Hostinger (SPA + PHP 8 API + MySQL SQL).");
