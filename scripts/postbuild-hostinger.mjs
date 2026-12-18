/**
 * Pós-build para Hostinger (hospedagem compartilhada Apache + PHP 8):
 * Garante que api/.htaccess, uploads/.htaccess e database/*.sql
 * estejam presentes dentro de dist/ prontos para envio ao public_html.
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
