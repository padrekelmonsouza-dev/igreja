/**
 * Publica dist/ na branch `hostinger` para deploy automático no public_html do hPanel,
 * preservando api/config.php, api/setup.lock e uploads/* no servidor.
 */
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const BRANCH = "hostinger";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(root, "dist");
const worktree = `${root}-deploy-hostinger`;

const git = (args, cwd = root) =>
  execFileSync("git", args, { cwd, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8" }).trim();
const gitOk = (args, cwd = root) => {
  try {
    git(args, cwd);
    return true;
  } catch {
    return false;
  }
};

if (!existsSync(join(distDir, "index.html"))) {
  console.error("[deploy] dist/index.html não encontrado. Rode `npm run build` antes.");
  process.exit(1);
}

if (!existsSync(worktree)) {
  git(["worktree", "prune"]);
  if (gitOk(["fetch", "origin", BRANCH])) {
    git(["worktree", "add", "-B", BRANCH, worktree, `origin/${BRANCH}`]);
  } else {
    git(["worktree", "add", "--detach", worktree]);
    git(["checkout", "--orphan", BRANCH], worktree);
    git(["rm", "-rf", "-q", "."], worktree);
  }
}

for (const entry of readdirSync(worktree)) {
  if (entry !== ".git") rmSync(join(worktree, entry), { recursive: true, force: true });
}
cpSync(distDir, worktree, { recursive: true });

writeFileSync(
  join(worktree, ".gitignore"),
  ["api/config.php", "api/setup.lock", "uploads/*", "!uploads/.htaccess", "!uploads/.gitkeep", ""].join("\n"),
);

git(["add", "-A"], worktree);
if (gitOk(["diff", "--cached", "--quiet"], worktree)) {
  console.log("[deploy] Nenhuma alteração desde o último deploy.");
  process.exit(0);
}

git(["commit", "-q", "-m", `Deploy Hostinger ${new Date().toISOString()}`], worktree);
execFileSync("git", ["push", "-u", "origin", BRANCH], { cwd: worktree, stdio: "inherit" });
console.log(`[deploy] Publicado na branch ${BRANCH} com sucesso.`);
