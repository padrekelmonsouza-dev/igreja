import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { join } from "node:path";
import type { Plugin } from "vite";
import type {
  AuditLog,
  CatalogEntry,
  ClergyMember,
  CommunityItem,
  DynamicPage,
  FaqEntry,
  GeneralSiteSettings,
  GlossaryEntry,
  HomePageContent,
  HubsContent,
  LiturgicalContent,
  MenuItem,
  PrayerRequestItem,
  StoreCategoryItem,
  StoreProductItem,
  User,
  UserRole,
  VocationalMessageItem,
} from "../src/types/cms";
import { createInitialPublicBootstrap } from "./seed-data";

interface StoredUser extends User {
  passwordHash: string;
}

interface LocalDbState {
  nextIds: Record<string, number>;
  users: StoredUser[];
  sessions: Record<string, { userId: number; expiresAt: number }>;
  auditLogs: AuditLog[];
  settings: {
    general: GeneralSiteSettings;
    home: HomePageContent;
    hubs: HubsContent;
    liturgical: LiturgicalContent;
  };
  menus: MenuItem[];
  pages: DynamicPage[];
  clergy: ClergyMember[];
  communities: CommunityItem[];
  catalog: CatalogEntry[];
  faq: FaqEntry[];
  glossary: GlossaryEntry[];
  storeCategories: StoreCategoryItem[];
  products: StoreProductItem[];
  prayerRequests: PrayerRequestItem[];
  vocationalMessages: VocationalMessageItem[];
}

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return timingSafeEqual(derived, keyBuf);
}

function nowIso(): string {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

function createInitialLocalDb(): LocalDbState {
  const seed = createInitialPublicBootstrap();
  const createdAt = nowIso();
  return {
    nextIds: {
      users: 4,
      audit: 1,
      menus: seed.menus.length + 1,
      pages: seed.pages.length + 1,
      clergy: seed.clergy.length + 1,
      communities: seed.communities.length + 1,
      catalog: seed.catalog.length + 1,
      faq: seed.faq.length + 1,
      glossary: seed.glossary.length + 1,
      storeCategories: seed.storeCategories.length + 1,
      products: seed.products.length + 1,
      prayerRequests: 1,
      vocationalMessages: 1,
    },
    users: [
      {
        id: 1,
        name: "Administrador Geral",
        email: "admin@theotokos.com.br",
        passwordHash: hashPassword("Theotokos@2026"),
        role: "admin",
        active: true,
        lastLoginAt: null,
        createdAt,
      },
      {
        id: 2,
        name: "Editor de Conteúdo",
        email: "editor@theotokos.com.br",
        passwordHash: hashPassword("Editor@2026"),
        role: "editor",
        active: true,
        lastLoginAt: null,
        createdAt,
      },
      {
        id: 3,
        name: "Gestor da Loja",
        email: "loja@theotokos.com.br",
        passwordHash: hashPassword("Loja@2026"),
        role: "lojista",
        active: true,
        lastLoginAt: null,
        createdAt,
      },
    ],
    sessions: {},
    auditLogs: [],
    settings: {
      general: seed.general,
      home: seed.home,
      hubs: seed.hubs,
      liturgical: seed.liturgical,
    },
    menus: seed.menus,
    pages: seed.pages,
    clergy: seed.clergy,
    communities: seed.communities,
    catalog: seed.catalog,
    faq: seed.faq,
    glossary: seed.glossary,
    storeCategories: seed.storeCategories,
    products: seed.products,
    prayerRequests: [],
    vocationalMessages: [],
  };
}

function parseCookies(req: IncomingMessage): Record<string, string> {
  const header = req.headers.cookie || "";
  const map: Record<string, string> = {};
  header.split(";").forEach((pair) => {
    const idx = pair.indexOf("=");
    if (idx > 0) {
      map[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
    }
  });
  return map;
}

function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, any>> {
  const buf = await readRawBody(req);
  if (!buf.length) return {};
  try {
    const parsed = JSON.parse(buf.toString("utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function sendJson(res: ServerResponse, data: unknown, status = 200) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

function parseMultipartSingleFile(
  raw: Buffer,
  contentType: string,
): { filename: string; mime: string; content: Buffer } | null {
  const match = /boundary=([^;\s]+)/i.exec(contentType);
  if (!match) return null;
  const boundary = `--${match[1].replace(/^"|"$/g, "")}`;
  const sep = Buffer.from(boundary);
  const start = raw.indexOf(sep);
  if (start < 0) return null;

  let offset = start + sep.length;
  while (offset < raw.length) {
    if (raw.subarray(offset, offset + 2).toString() === "--") break;
    if (raw.subarray(offset, offset + 2).toString() === "\r\n") offset += 2;
    const headerEnd = raw.indexOf(Buffer.from("\r\n\r\n"), offset);
    if (headerEnd < 0) break;
    const headersText = raw.subarray(offset, headerEnd).toString("utf8");
    const bodyStart = headerEnd + 4;
    const nextBoundary = raw.indexOf(sep, bodyStart);
    if (nextBoundary < 0) break;
    const bodyEnd = nextBoundary - 2; // strip trailing \r\n

    if (/filename="/i.test(headersText)) {
      const fnMatch = /filename="([^"]+)"/i.exec(headersText);
      const ctMatch = /Content-Type:\s*([^\r\n]+)/i.exec(headersText);
      return {
        filename: fnMatch?.[1] || "upload.bin",
        mime: (ctMatch?.[1] || "application/octet-stream").trim().toLowerCase(),
        content: raw.subarray(bodyStart, Math.max(bodyStart, bodyEnd)),
      };
    }
    offset = nextBoundary + sep.length;
  }
  return null;
}

function sanitizeUser(u: StoredUser): User {
  const { passwordHash: _omit, ...rest } = u;
  return rest;
}

function normalizePath(p: string): string {
  const trimmed = p.trim();
  if (!trimmed) return "/";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : "/";
}

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || `item-${Date.now()}`;
}

export function localApiPlugin(): Plugin {
  const rootDir = process.cwd();
  const dataDir = join(rootDir, ".local-data");
  const dbPath = join(dataDir, "local-db.json");

  let db: LocalDbState;

  function loadDb(): LocalDbState {
    if (existsSync(dbPath)) {
      try {
        return JSON.parse(readFileSync(dbPath, "utf8")) as LocalDbState;
      } catch {
        // fallback to fresh seed
      }
    }
    mkdirSync(dataDir, { recursive: true });
    const fresh = createInitialLocalDb();
    writeFileSync(dbPath, JSON.stringify(fresh, null, 2), "utf8");
    return fresh;
  }

  function saveDb() {
    mkdirSync(dataDir, { recursive: true });
    writeFileSync(dbPath, JSON.stringify(db, null, 2), "utf8");
  }

  function nextId(key: string): number {
    const id = db.nextIds[key] || 1;
    db.nextIds[key] = id + 1;
    return id;
  }

  function logAudit(user: User | null, action: string, entityType: string, entityId: string | null = null, details: string | null = null) {
    db.auditLogs.unshift({
      id: nextId("audit"),
      userId: user?.id ?? null,
      userName: user?.name ?? "Sistema",
      action,
      entityType,
      entityId,
      details,
      createdAt: nowIso(),
    });
    if (db.auditLogs.length > 200) db.auditLogs.length = 200;
  }

  function currentUser(req: IncomingMessage): User | null {
    const token = parseCookies(req).th_session;
    if (!token) return null;
    const hash = createHash("sha256").update(token).digest("hex");
    const sess = db.sessions[hash];
    if (!sess || sess.expiresAt < Date.now()) return null;
    const u = db.users.find((x) => x.id === sess.userId && x.active);
    return u ? sanitizeUser(u) : null;
  }

  function requireRole(req: IncomingMessage, res: ServerResponse, roles: UserRole[]): User | null {
    const u = currentUser(req);
    if (!u) {
      sendJson(res, { error: "Sessão expirada ou não autenticada." }, 401);
      return null;
    }
    if (!roles.includes(u.role)) {
      sendJson(res, { error: "Você não possui permissão para realizar esta ação." }, 403);
      return null;
    }
    return u;
  }

  db = loadDb();

  async function handler(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const rawUrl = req.url || "/";
    if (!rawUrl.startsWith("/api/")) {
      next();
      return;
    }

    const method = (req.method || "GET").toUpperCase();
    if (method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    const urlObj = new URL(rawUrl, "http://localhost");
    const route = urlObj.pathname.replace(/^\/api\/?/, "").replace(/\/+$/, "");

    try {
      // =======================================================================
      // AUTH
      // =======================================================================
      if (route === "auth/me" && method === "GET") {
        sendJson(res, { user: currentUser(req) });
        return;
      }

      if (route === "auth/login" && method === "POST") {
        const body = await readJsonBody(req);
        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");
        const u = db.users.find((x) => x.email.toLowerCase() === email);
        if (!u || !u.active || !verifyPassword(password, u.passwordHash)) {
          sendJson(res, { error: "E-mail ou senha inválidos." }, 401);
          return;
        }
        const token = randomBytes(32).toString("hex");
        const hash = createHash("sha256").update(token).digest("hex");
        db.sessions[hash] = { userId: u.id, expiresAt: Date.now() + 7 * 86400 * 1000 };
        u.lastLoginAt = nowIso();
        const safe = sanitizeUser(u);
        logAudit(safe, "login", "user", String(u.id), "Login realizado");
        saveDb();
        res.setHeader(
          "Set-Cookie",
          `th_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 86400}`,
        );
        sendJson(res, { user: safe });
        return;
      }

      if (route === "auth/logout" && method === "POST") {
        const token = parseCookies(req).th_session;
        if (token) {
          const hash = createHash("sha256").update(token).digest("hex");
          delete db.sessions[hash];
          saveDb();
        }
        res.setHeader("Set-Cookie", "th_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
        sendJson(res, { ok: true });
        return;
      }

      if (route === "auth/password" && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor", "lojista"]);
        if (!u) return;
        const body = await readJsonBody(req);
        const currentPassword = String(body.currentPassword || "");
        const newPassword = String(body.newPassword || "");
        if (newPassword.length < 6) {
          sendJson(res, { error: "A nova senha deve ter no mínimo 6 caracteres." }, 400);
          return;
        }
        const stored = db.users.find((x) => x.id === u.id)!;
        if (!verifyPassword(currentPassword, stored.passwordHash)) {
          sendJson(res, { error: "A senha atual está incorreta." }, 400);
          return;
        }
        stored.passwordHash = hashPassword(newPassword);
        logAudit(u, "change_password", "user", String(u.id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // PUBLIC
      // =======================================================================
      if (route === "public/bootstrap" && method === "GET") {
        sendJson(res, {
          general: db.settings.general,
          home: db.settings.home,
          hubs: db.settings.hubs,
          liturgical: db.settings.liturgical,
          menus: db.menus.filter((m) => m.visible).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          pages: db.pages.filter((p) => p.published).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          clergy: db.clergy.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          communities: db.communities.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          catalog: db.catalog.filter((c) => c.visible).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          faq: db.faq.filter((f) => f.visible).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          glossary: db.glossary.filter((g) => g.visible).sort((a, b) => a.term.localeCompare(b.term, "pt-BR")),
          storeCategories: [...db.storeCategories].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          products: db.products.filter((p) => p.active).sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
        });
        return;
      }

      if (route === "public/prayer-requests" && method === "POST") {
        const b = await readJsonBody(req);
        const name = String(b.name || "").trim().slice(0, 140);
        const city = String(b.city || "").trim().slice(0, 100);
        const requestText = String(b.request || "").trim().slice(0, 2000);
        if (!name || !requestText) {
          sendJson(res, { error: "Informe seu nome e o pedido de oração." }, 400);
          return;
        }
        const item: PrayerRequestItem = {
          id: nextId("prayerRequests"),
          name,
          city,
          request: requestText,
          publicId: Boolean(b.publicId),
          status: "pending",
          createdAt: nowIso(),
        };
        db.prayerRequests.unshift(item);
        saveDb();
        sendJson(res, { ok: true, id: item.id }, 201);
        return;
      }

      if (route === "public/vocational" && method === "POST") {
        const b = await readJsonBody(req);
        const name = String(b.name || "").trim().slice(0, 140);
        const message = String(b.message || "").trim().slice(0, 2000);
        if (!name || !message) {
          sendJson(res, { error: "Informe nome e mensagem." }, 400);
          return;
        }
        const item: VocationalMessageItem = {
          id: nextId("vocationalMessages"),
          name,
          whatsapp: String(b.whatsapp || "").trim().slice(0, 40),
          phone: String(b.phone || "").trim().slice(0, 40),
          email: String(b.email || "").trim().slice(0, 180),
          message,
          status: "unread",
          createdAt: nowIso(),
        };
        db.vocationalMessages.unshift(item);
        saveDb();
        sendJson(res, { ok: true, id: item.id }, 201);
        return;
      }

      // =======================================================================
      // ADMIN DASHBOARD & UPLOAD
      // =======================================================================
      if (route === "admin/dashboard" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor", "lojista"]);
        if (!u) return;
        sendJson(res, {
          counts: {
            menus: db.menus.length,
            pages: db.pages.length,
            clergy: db.clergy.length,
            communities: db.communities.length,
            catalog: db.catalog.length,
            products: db.products.length,
            faq: db.faq.length,
            glossary: db.glossary.length,
            pendingPrayers: db.prayerRequests.filter((p) => p.status === "pending").length,
            unreadVocational: db.vocationalMessages.filter((v) => v.status === "unread").length,
            users: db.users.length,
          },
          recentLogs: db.auditLogs.slice(0, 15),
          recentPrayers: db.prayerRequests.slice(0, 5),
          recentVocational: db.vocationalMessages.slice(0, 5),
        });
        return;
      }

      if (route === "admin/upload" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor", "lojista"]);
        if (!u) return;
        const ct = String(req.headers["content-type"] || "");
        const raw = await readRawBody(req);
        const parsed = parseMultipartSingleFile(raw, ct);
        if (!parsed) {
          sendJson(res, { error: "Arquivo não encontrado no upload." }, 400);
          return;
        }
        const extMap: Record<string, string> = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/svg+xml": "svg",
          "video/mp4": "mp4",
          "application/pdf": "pdf",
        };
        const ext = extMap[parsed.mime];
        if (!ext) {
          sendJson(res, { error: "Formato não permitido. Use JPG, PNG, WebP, MP4 ou PDF." }, 400);
          return;
        }
        const subDir = new Date().toISOString().slice(0, 7);
        const targetDir = join(rootDir, "public", "uploads", subDir);
        mkdirSync(targetDir, { recursive: true });
        const filename = `${randomBytes(10).toString("hex")}.${ext}`;
        writeFileSync(join(targetDir, filename), parsed.content);
        const url = `/uploads/${subDir}/${filename}`;
        logAudit(u, "upload", "media", filename, url);
        saveDb();
        sendJson(res, { url }, 201);
        return;
      }

      // =======================================================================
      // ADMIN SETTINGS (general, home, hubs, liturgical)
      // =======================================================================
      if (route === "admin/settings" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor", "lojista"]);
        if (!u) return;
        sendJson(res, db.settings);
        return;
      }

      const settingsMatch = /^admin\/settings\/(general|home|hubs|liturgical)$/.exec(route);
      if (settingsMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const key = settingsMatch[1] as keyof LocalDbState["settings"];
        const b = await readJsonBody(req);
        db.settings[key] = { ...db.settings[key], ...b } as any;
        logAudit(u, "update_settings", "settings", key);
        saveDb();
        sendJson(res, { ok: true, data: db.settings[key] });
        return;
      }

      // =======================================================================
      // ADMIN MENUS
      // =======================================================================
      if (route === "admin/menus" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, {
          menus: [...db.menus].sort((a, b) => a.location.localeCompare(b.location) || a.sortOrder - b.sortOrder || a.id - b.id),
        });
        return;
      }

      if (route === "admin/menus" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const label = String(b.label || "").trim();
        const href = normalizePath(String(b.href || `/${slugify(label)}`));
        if (!label) {
          sendJson(res, { error: "Informe o nome do menu." }, 400);
          return;
        }
        const location = b.location || "header";
        const sameLoc = db.menus.filter((m) => m.location === location);
        const item: MenuItem = {
          id: nextId("menus"),
          location,
          parentId: b.parentId ? Number(b.parentId) : null,
          label,
          href,
          icon: String(b.icon || "church"),
          openInNewTab: Boolean(b.openInNewTab),
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : sameLoc.length + 1,
          visible: b.visible !== false,
        };
        db.menus.push(item);

        let createdPage: DynamicPage | null = null;
        if (b.createPage && href.startsWith("/") && !db.pages.some((p) => p.path === href)) {
          createdPage = {
            id: nextId("pages"),
            path: href,
            kicker: String(b.pageKicker || "Associação Theotokos"),
            title: String(b.pageTitle || label),
            intro: String(b.pageIntro || `Conteúdo da página ${label}. Edite este texto no painel administrativo.`),
            description: String(b.pageIntro || `${label} — Associação Theotokos`),
            coverImage: String(b.pageCoverImage || ""),
            category: "institucional",
            sections: [
              {
                title: label,
                body: [
                  String(b.pageBody || `Esta página foi criada dinamicamente junto ao menu "${label}". Edite o texto, adicione seções e imagens pelo painel administrativo.`),
                ],
              },
            ],
            related: [],
            published: true,
            sortOrder: db.pages.length + 1,
          };
          db.pages.push(createdPage);
        }

        logAudit(u, "create_menu", "menu", String(item.id), `${item.label} -> ${item.href}`);
        saveDb();
        sendJson(res, { item, createdPage }, 201);
        return;
      }

      if (route === "admin/menus/reorder" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const items = Array.isArray(b.items) ? b.items : [];
        items.forEach((entry: any) => {
          const m = db.menus.find((x) => x.id === Number(entry.id));
          if (m) m.sortOrder = Number(entry.sortOrder);
        });
        logAudit(u, "reorder_menus", "menu", null);
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      const menuIdMatch = /^admin\/menus\/(\d+)$/.exec(route);
      if (menuIdMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(menuIdMatch[1]);
        const idx = db.menus.findIndex((m) => m.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Item de menu não encontrado." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        const cur = db.menus[idx];
        db.menus[idx] = {
          ...cur,
          location: b.location ?? cur.location,
          parentId: b.parentId !== undefined ? (b.parentId ? Number(b.parentId) : null) : cur.parentId,
          label: b.label !== undefined ? String(b.label).trim() : cur.label,
          href: b.href !== undefined ? normalizePath(String(b.href)) : cur.href,
          icon: b.icon !== undefined ? String(b.icon) : cur.icon,
          openInNewTab: b.openInNewTab !== undefined ? Boolean(b.openInNewTab) : cur.openInNewTab,
          sortOrder: b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          visible: b.visible !== undefined ? Boolean(b.visible) : cur.visible,
        };
        logAudit(u, "update_menu", "menu", String(id), db.menus[idx].label);
        saveDb();
        sendJson(res, { item: db.menus[idx] });
        return;
      }

      if (menuIdMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(menuIdMatch[1]);
        db.menus = db.menus.filter((m) => m.id !== id);
        logAudit(u, "delete_menu", "menu", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN PAGES
      // =======================================================================
      if (route === "admin/pages" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, { pages: [...db.pages].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id) });
        return;
      }

      if (route === "admin/pages" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const title = String(b.title || "").trim();
        const path = normalizePath(String(b.path || `/${slugify(title)}`));
        if (!title) {
          sendJson(res, { error: "Informe o título da página." }, 400);
          return;
        }
        if (db.pages.some((p) => p.path === path)) {
          sendJson(res, { error: `Já existe uma página com o caminho ${path}.` }, 409);
          return;
        }
        const page: DynamicPage = {
          id: nextId("pages"),
          path,
          kicker: String(b.kicker || ""),
          title,
          intro: String(b.intro || ""),
          description: String(b.description || b.intro || title),
          coverImage: String(b.coverImage || ""),
          category: String(b.category || "institucional"),
          sections: Array.isArray(b.sections) ? b.sections : [],
          related: Array.isArray(b.related) ? b.related : [],
          published: b.published !== false,
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : db.pages.length + 1,
          updatedAt: nowIso(),
        };
        db.pages.push(page);
        logAudit(u, "create_page", "page", String(page.id), page.path);
        saveDb();
        sendJson(res, { page }, 201);
        return;
      }

      const pageIdMatch = /^admin\/pages\/(\d+)$/.exec(route);
      if (pageIdMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(pageIdMatch[1]);
        const idx = db.pages.findIndex((p) => p.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Página não encontrada." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        const cur = db.pages[idx];
        const nextPath = b.path !== undefined ? normalizePath(String(b.path)) : cur.path;
        if (nextPath !== cur.path && db.pages.some((p) => p.path === nextPath && p.id !== id)) {
          sendJson(res, { error: `Já existe outra página com o caminho ${nextPath}.` }, 409);
          return;
        }
        db.pages[idx] = {
          ...cur,
          path: nextPath,
          kicker: b.kicker !== undefined ? String(b.kicker) : cur.kicker,
          title: b.title !== undefined ? String(b.title).trim() : cur.title,
          intro: b.intro !== undefined ? String(b.intro) : cur.intro,
          description: b.description !== undefined ? String(b.description) : cur.description,
          coverImage: b.coverImage !== undefined ? String(b.coverImage) : cur.coverImage,
          category: b.category !== undefined ? String(b.category) : cur.category,
          sections: Array.isArray(b.sections) ? b.sections : cur.sections,
          related: Array.isArray(b.related) ? b.related : cur.related,
          published: b.published !== undefined ? Boolean(b.published) : cur.published,
          sortOrder: b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          updatedAt: nowIso(),
        };
        logAudit(u, "update_page", "page", String(id), db.pages[idx].path);
        saveDb();
        sendJson(res, { page: db.pages[idx] });
        return;
      }

      if (pageIdMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(pageIdMatch[1]);
        db.pages = db.pages.filter((p) => p.id !== id);
        logAudit(u, "delete_page", "page", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN CLERGY
      // =======================================================================
      if (route === "admin/clergy" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, { clergy: [...db.clergy].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id) });
        return;
      }

      if (route === "admin/clergy" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const name = String(b.name || "").trim();
        if (!name) {
          sendJson(res, { error: "Informe o nome do membro do clero." }, 400);
          return;
        }
        const slug = slugify(String(b.slug || name));
        if (db.clergy.some((c) => c.slug === slug)) {
          sendJson(res, { error: "Já existe um perfil com este slug." }, 409);
          return;
        }
        const item: ClergyMember = {
          id: nextId("clergy"),
          slug,
          name,
          role: String(b.role || ""),
          category: b.category || "presbitero",
          image: String(b.image || "/media/logo-theotokos-card.webp"),
          summary: String(b.summary || ""),
          facts: Array.isArray(b.facts) ? b.facts : [],
          sections: Array.isArray(b.sections) ? b.sections : [],
          gallery: Array.isArray(b.gallery) ? b.gallery : [],
          timeline: Array.isArray(b.timeline) ? b.timeline : [],
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : db.clergy.length + 1,
          visible: b.visible !== false,
        };
        db.clergy.push(item);
        logAudit(u, "create_clergy", "clergy", String(item.id), item.name);
        saveDb();
        sendJson(res, { item }, 201);
        return;
      }

      const clergyIdMatch = /^admin\/clergy\/(\d+)$/.exec(route);
      if (clergyIdMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(clergyIdMatch[1]);
        const idx = db.clergy.findIndex((c) => c.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Perfil do clero não encontrado." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        const cur = db.clergy[idx];
        db.clergy[idx] = {
          ...cur,
          slug: b.slug ? slugify(String(b.slug)) : cur.slug,
          name: b.name !== undefined ? String(b.name).trim() : cur.name,
          role: b.role !== undefined ? String(b.role) : cur.role,
          category: b.category ?? cur.category,
          image: b.image !== undefined ? String(b.image) : cur.image,
          summary: b.summary !== undefined ? String(b.summary) : cur.summary,
          facts: Array.isArray(b.facts) ? b.facts : cur.facts,
          sections: Array.isArray(b.sections) ? b.sections : cur.sections,
          gallery: Array.isArray(b.gallery) ? b.gallery : cur.gallery,
          timeline: Array.isArray(b.timeline) ? b.timeline : cur.timeline,
          sortOrder: b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          visible: b.visible !== undefined ? Boolean(b.visible) : cur.visible,
        };
        logAudit(u, "update_clergy", "clergy", String(id), db.clergy[idx].name);
        saveDb();
        sendJson(res, { item: db.clergy[idx] });
        return;
      }

      if (clergyIdMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(clergyIdMatch[1]);
        db.clergy = db.clergy.filter((c) => c.id !== id);
        logAudit(u, "delete_clergy", "clergy", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN COMMUNITIES
      // =======================================================================
      if (route === "admin/communities" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, { communities: [...db.communities].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id) });
        return;
      }

      if (route === "admin/communities" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const name = String(b.name || "").trim();
        if (!name) {
          sendJson(res, { error: "Informe o nome da comunidade." }, 400);
          return;
        }
        const slug = slugify(String(b.slug || name));
        const item: CommunityItem = {
          id: nextId("communities"),
          slug,
          name,
          city: String(b.city || ""),
          state: String(b.state || ""),
          stateName: String(b.stateName || ""),
          address: String(b.address || ""),
          cep: String(b.cep || ""),
          phone: String(b.phone || ""),
          whatsapp: String(b.whatsapp || ""),
          email: String(b.email || ""),
          clergy: String(b.clergy || ""),
          clergyHref: String(b.clergyHref || ""),
          patron: String(b.patron || ""),
          scheduleNote: String(b.scheduleNote || ""),
          photos: Array.isArray(b.photos) ? b.photos : [],
          mapsQuery: String(b.mapsQuery || b.address || ""),
          summary: String(b.summary || ""),
          pendingOfficial: Array.isArray(b.pendingOfficial) ? b.pendingOfficial : [],
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : db.communities.length + 1,
          visible: b.visible !== false,
        };
        db.communities.push(item);
        logAudit(u, "create_community", "community", String(item.id), item.name);
        saveDb();
        sendJson(res, { item }, 201);
        return;
      }

      const commIdMatch = /^admin\/communities\/(\d+)$/.exec(route);
      if (commIdMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(commIdMatch[1]);
        const idx = db.communities.findIndex((c) => c.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Comunidade não encontrada." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        const cur = db.communities[idx];
        db.communities[idx] = {
          ...cur,
          slug: b.slug ? slugify(String(b.slug)) : cur.slug,
          name: b.name !== undefined ? String(b.name).trim() : cur.name,
          city: b.city !== undefined ? String(b.city) : cur.city,
          state: b.state !== undefined ? String(b.state) : cur.state,
          stateName: b.stateName !== undefined ? String(b.stateName) : cur.stateName,
          address: b.address !== undefined ? String(b.address) : cur.address,
          cep: b.cep !== undefined ? String(b.cep) : cur.cep,
          phone: b.phone !== undefined ? String(b.phone) : cur.phone,
          whatsapp: b.whatsapp !== undefined ? String(b.whatsapp) : cur.whatsapp,
          email: b.email !== undefined ? String(b.email) : cur.email,
          clergy: b.clergy !== undefined ? String(b.clergy) : cur.clergy,
          clergyHref: b.clergyHref !== undefined ? String(b.clergyHref) : cur.clergyHref,
          patron: b.patron !== undefined ? String(b.patron) : cur.patron,
          scheduleNote: b.scheduleNote !== undefined ? String(b.scheduleNote) : cur.scheduleNote,
          photos: Array.isArray(b.photos) ? b.photos : cur.photos,
          mapsQuery: b.mapsQuery !== undefined ? String(b.mapsQuery) : cur.mapsQuery,
          summary: b.summary !== undefined ? String(b.summary) : cur.summary,
          pendingOfficial: Array.isArray(b.pendingOfficial) ? b.pendingOfficial : cur.pendingOfficial,
          sortOrder: b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          visible: b.visible !== undefined ? Boolean(b.visible) : cur.visible,
        };
        logAudit(u, "update_community", "community", String(id), db.communities[idx].name);
        saveDb();
        sendJson(res, { item: db.communities[idx] });
        return;
      }

      if (commIdMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(commIdMatch[1]);
        db.communities = db.communities.filter((c) => c.id !== id);
        logAudit(u, "delete_community", "community", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN CATALOG (news, event, video, library, formation)
      // =======================================================================
      if (route === "admin/catalog" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, { items: [...db.catalog].sort((a, b) => a.sortOrder - b.sortOrder || b.id - a.id) });
        return;
      }

      if (route === "admin/catalog" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const title = String(b.title || "").trim();
        if (!title) {
          sendJson(res, { error: "Informe o título da publicação." }, 400);
          return;
        }
        const item: CatalogEntry = {
          id: nextId("catalog"),
          kind: b.kind || "news",
          slug: slugify(String(b.slug || title)),
          category: String(b.category || "geral"),
          title,
          summary: String(b.summary || ""),
          body: Array.isArray(b.body) ? b.body : [],
          href: String(b.href || ""),
          image: String(b.image || ""),
          eventDate: String(b.eventDate || ""),
          author: String(b.author || ""),
          youtubeId: String(b.youtubeId || ""),
          fileUrl: String(b.fileUrl || ""),
          featured: Boolean(b.featured),
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : db.catalog.length + 1,
          visible: b.visible !== false,
        };
        db.catalog.push(item);
        logAudit(u, "create_catalog", "catalog", String(item.id), `${item.kind}: ${item.title}`);
        saveDb();
        sendJson(res, { item }, 201);
        return;
      }

      const catItemMatch = /^admin\/catalog\/(\d+)$/.exec(route);
      if (catItemMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(catItemMatch[1]);
        const idx = db.catalog.findIndex((c) => c.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Publicação não encontrada." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        const cur = db.catalog[idx];
        db.catalog[idx] = {
          ...cur,
          kind: b.kind ?? cur.kind,
          slug: b.slug ? slugify(String(b.slug)) : cur.slug,
          category: b.category !== undefined ? String(b.category) : cur.category,
          title: b.title !== undefined ? String(b.title).trim() : cur.title,
          summary: b.summary !== undefined ? String(b.summary) : cur.summary,
          body: Array.isArray(b.body) ? b.body : cur.body,
          href: b.href !== undefined ? String(b.href) : cur.href,
          image: b.image !== undefined ? String(b.image) : cur.image,
          eventDate: b.eventDate !== undefined ? String(b.eventDate) : cur.eventDate,
          author: b.author !== undefined ? String(b.author) : cur.author,
          youtubeId: b.youtubeId !== undefined ? String(b.youtubeId) : cur.youtubeId,
          fileUrl: b.fileUrl !== undefined ? String(b.fileUrl) : cur.fileUrl,
          featured: b.featured !== undefined ? Boolean(b.featured) : cur.featured,
          sortOrder: b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          visible: b.visible !== undefined ? Boolean(b.visible) : cur.visible,
        };
        logAudit(u, "update_catalog", "catalog", String(id), db.catalog[idx].title);
        saveDb();
        sendJson(res, { item: db.catalog[idx] });
        return;
      }

      if (catItemMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(catItemMatch[1]);
        db.catalog = db.catalog.filter((c) => c.id !== id);
        logAudit(u, "delete_catalog", "catalog", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN FAQ & GLOSSARY
      // =======================================================================
      if (route === "admin/faq" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, { items: [...db.faq].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id) });
        return;
      }

      if (route === "admin/faq" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const item: FaqEntry = {
          id: nextId("faq"),
          question: String(b.question || "").trim(),
          answer: String(b.answer || "").trim(),
          href: String(b.href || "").trim(),
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : db.faq.length + 1,
          visible: b.visible !== false,
        };
        db.faq.push(item);
        logAudit(u, "create_faq", "faq", String(item.id), item.question);
        saveDb();
        sendJson(res, { item }, 201);
        return;
      }

      const faqMatch = /^admin\/faq\/(\d+)$/.exec(route);
      if (faqMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(faqMatch[1]);
        const idx = db.faq.findIndex((f) => f.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Pergunta não encontrada." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        db.faq[idx] = { ...db.faq[idx], ...b, id };
        logAudit(u, "update_faq", "faq", String(id));
        saveDb();
        sendJson(res, { item: db.faq[idx] });
        return;
      }

      if (faqMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(faqMatch[1]);
        db.faq = db.faq.filter((f) => f.id !== id);
        logAudit(u, "delete_faq", "faq", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      if (route === "admin/glossary" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, { items: [...db.glossary].sort((a, b) => a.term.localeCompare(b.term, "pt-BR")) });
        return;
      }

      if (route === "admin/glossary" && method === "POST") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const item: GlossaryEntry = {
          id: nextId("glossary"),
          term: String(b.term || "").trim(),
          definition: String(b.definition || "").trim(),
          href: String(b.href || "").trim(),
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : db.glossary.length + 1,
          visible: b.visible !== false,
        };
        db.glossary.push(item);
        logAudit(u, "create_glossary", "glossary", String(item.id), item.term);
        saveDb();
        sendJson(res, { item }, 201);
        return;
      }

      const glossaryMatch = /^admin\/glossary\/(\d+)$/.exec(route);
      if (glossaryMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(glossaryMatch[1]);
        const idx = db.glossary.findIndex((g) => g.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Termo não encontrado." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        db.glossary[idx] = { ...db.glossary[idx], ...b, id };
        logAudit(u, "update_glossary", "glossary", String(id));
        saveDb();
        sendJson(res, { item: db.glossary[idx] });
        return;
      }

      if (glossaryMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(glossaryMatch[1]);
        db.glossary = db.glossary.filter((g) => g.id !== id);
        logAudit(u, "delete_glossary", "glossary", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN STORE
      // =======================================================================
      if (route === "admin/store" && method === "GET") {
        const u = requireRole(req, res, ["admin", "lojista"]);
        if (!u) return;
        sendJson(res, {
          categories: [...db.storeCategories].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          products: [...db.products].sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id),
          storeConfig: {
            storeWhatsapp: db.settings.general.storeWhatsapp,
            storeKicker: db.settings.general.storeKicker,
            storeTitle: db.settings.general.storeTitle,
            storeSubtitle: db.settings.general.storeSubtitle,
            storePixKey: db.settings.general.storePixKey,
          },
        });
        return;
      }

      if (route === "admin/store/config" && method === "PUT") {
        const u = requireRole(req, res, ["admin", "lojista"]);
        if (!u) return;
        const b = await readJsonBody(req);
        if (b.storeWhatsapp !== undefined) db.settings.general.storeWhatsapp = String(b.storeWhatsapp);
        if (b.storeKicker !== undefined) db.settings.general.storeKicker = String(b.storeKicker);
        if (b.storeTitle !== undefined) db.settings.general.storeTitle = String(b.storeTitle);
        if (b.storeSubtitle !== undefined) db.settings.general.storeSubtitle = String(b.storeSubtitle);
        if (b.storePixKey !== undefined) db.settings.general.storePixKey = String(b.storePixKey);
        logAudit(u, "update_store_config", "store", "config");
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      if (route === "admin/store/categories" && method === "POST") {
        const u = requireRole(req, res, ["admin", "lojista"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const label = String(b.label || "").trim();
        const slug = slugify(String(b.slug || label));
        const item: StoreCategoryItem = {
          id: nextId("storeCategories"),
          slug,
          label,
          sortOrder: db.storeCategories.length + 1,
        };
        db.storeCategories.push(item);
        logAudit(u, "create_store_category", "store_category", String(item.id), item.label);
        saveDb();
        sendJson(res, { item }, 201);
        return;
      }

      const scDel = /^admin\/store\/categories\/(\d+)$/.exec(route);
      if (scDel && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "lojista"]);
        if (!u) return;
        const id = Number(scDel[1]);
        db.storeCategories = db.storeCategories.filter((c) => c.id !== id);
        logAudit(u, "delete_store_category", "store_category", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      if (route === "admin/store/products" && method === "POST") {
        const u = requireRole(req, res, ["admin", "lojista"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const name = String(b.name || "").trim();
        const item: StoreProductItem = {
          id: nextId("products"),
          slug: slugify(String(b.slug || name)),
          name,
          subtitle: String(b.subtitle || ""),
          category: String(b.category || "livros"),
          badge: String(b.badge || ""),
          image: String(b.image || "/media/logo-theotokos-card.webp"),
          price: b.price !== null && b.price !== "" && b.price !== undefined ? Number(b.price) : null,
          summary: String(b.summary || ""),
          description: Array.isArray(b.description) ? b.description : [],
          details: Array.isArray(b.details) ? b.details : [],
          active: b.active !== false,
          sortOrder: Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : db.products.length + 1,
        };
        db.products.push(item);
        logAudit(u, "create_product", "product", String(item.id), item.name);
        saveDb();
        sendJson(res, { item }, 201);
        return;
      }

      const prodMatch = /^admin\/store\/products\/(\d+)$/.exec(route);
      if (prodMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "lojista"]);
        if (!u) return;
        const id = Number(prodMatch[1]);
        const idx = db.products.findIndex((p) => p.id === id);
        if (idx < 0) {
          sendJson(res, { error: "Produto não encontrado." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        const cur = db.products[idx];
        db.products[idx] = {
          ...cur,
          slug: b.slug ? slugify(String(b.slug)) : cur.slug,
          name: b.name !== undefined ? String(b.name).trim() : cur.name,
          subtitle: b.subtitle !== undefined ? String(b.subtitle) : cur.subtitle,
          category: b.category !== undefined ? String(b.category) : cur.category,
          badge: b.badge !== undefined ? String(b.badge) : cur.badge,
          image: b.image !== undefined ? String(b.image) : cur.image,
          price: b.price === "" || b.price === null ? null : b.price !== undefined ? Number(b.price) : cur.price,
          summary: b.summary !== undefined ? String(b.summary) : cur.summary,
          description: Array.isArray(b.description) ? b.description : cur.description,
          details: Array.isArray(b.details) ? b.details : cur.details,
          active: b.active !== undefined ? Boolean(b.active) : cur.active,
          sortOrder: b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
        };
        logAudit(u, "update_product", "product", String(id), db.products[idx].name);
        saveDb();
        sendJson(res, { item: db.products[idx] });
        return;
      }

      if (prodMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "lojista"]);
        if (!u) return;
        const id = Number(prodMatch[1]);
        db.products = db.products.filter((p) => p.id !== id);
        logAudit(u, "delete_product", "product", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN PRAYER REQUESTS & VOCATIONAL MESSAGES
      // =======================================================================
      if (route === "admin/requests" && method === "GET") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        sendJson(res, {
          prayers: db.prayerRequests,
          vocational: db.vocationalMessages,
        });
        return;
      }

      const prayerMatch = /^admin\/prayer-requests\/(\d+)$/.exec(route);
      if (prayerMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(prayerMatch[1]);
        const item = db.prayerRequests.find((p) => p.id === id);
        if (!item) {
          sendJson(res, { error: "Pedido não encontrado." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        if (b.status) item.status = b.status;
        logAudit(u, "update_prayer", "prayer_request", String(id), item.status);
        saveDb();
        sendJson(res, { item });
        return;
      }

      if (prayerMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(prayerMatch[1]);
        db.prayerRequests = db.prayerRequests.filter((p) => p.id !== id);
        logAudit(u, "delete_prayer", "prayer_request", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      const vocMatch = /^admin\/vocational\/(\d+)$/.exec(route);
      if (vocMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(vocMatch[1]);
        const item = db.vocationalMessages.find((v) => v.id === id);
        if (!item) {
          sendJson(res, { error: "Mensagem não encontrada." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        if (b.status) item.status = b.status;
        logAudit(u, "update_vocational", "vocational", String(id), item.status);
        saveDb();
        sendJson(res, { item });
        return;
      }

      if (vocMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin", "editor"]);
        if (!u) return;
        const id = Number(vocMatch[1]);
        db.vocationalMessages = db.vocationalMessages.filter((v) => v.id !== id);
        logAudit(u, "delete_vocational", "vocational", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      // =======================================================================
      // ADMIN USERS & AUDIT
      // =======================================================================
      if (route === "admin/users" && method === "GET") {
        const u = requireRole(req, res, ["admin"]);
        if (!u) return;
        sendJson(res, {
          users: db.users.map(sanitizeUser),
          auditLogs: db.auditLogs.slice(0, 80),
        });
        return;
      }

      if (route === "admin/users" && method === "POST") {
        const u = requireRole(req, res, ["admin"]);
        if (!u) return;
        const b = await readJsonBody(req);
        const name = String(b.name || "").trim();
        const email = String(b.email || "").trim().toLowerCase();
        const password = String(b.password || "");
        const role = (b.role || "editor") as UserRole;
        if (!name || !email || password.length < 6) {
          sendJson(res, { error: "Informe nome, e-mail e senha (mínimo 6 caracteres)." }, 400);
          return;
        }
        if (db.users.some((x) => x.email.toLowerCase() === email)) {
          sendJson(res, { error: "Já existe um usuário com este e-mail." }, 409);
          return;
        }
        const created: StoredUser = {
          id: nextId("users"),
          name,
          email,
          passwordHash: hashPassword(password),
          role,
          active: true,
          lastLoginAt: null,
          createdAt: nowIso(),
        };
        db.users.push(created);
        logAudit(u, "create_user", "user", String(created.id), `${created.email} (${created.role})`);
        saveDb();
        sendJson(res, { user: sanitizeUser(created) }, 201);
        return;
      }

      const userIdMatch = /^admin\/users\/(\d+)$/.exec(route);
      if (userIdMatch && method === "PUT") {
        const u = requireRole(req, res, ["admin"]);
        if (!u) return;
        const id = Number(userIdMatch[1]);
        const target = db.users.find((x) => x.id === id);
        if (!target) {
          sendJson(res, { error: "Usuário não encontrado." }, 404);
          return;
        }
        const b = await readJsonBody(req);
        if (b.name) target.name = String(b.name).trim();
        if (b.role) target.role = b.role;
        if (b.active !== undefined) target.active = Boolean(b.active);
        if (b.password && String(b.password).length >= 6) {
          target.passwordHash = hashPassword(String(b.password));
        }
        logAudit(u, "update_user", "user", String(id), target.email);
        saveDb();
        sendJson(res, { user: sanitizeUser(target) });
        return;
      }

      if (userIdMatch && method === "DELETE") {
        const u = requireRole(req, res, ["admin"]);
        if (!u) return;
        const id = Number(userIdMatch[1]);
        if (id === u.id) {
          sendJson(res, { error: "Você não pode excluir seu próprio usuário." }, 400);
          return;
        }
        db.users = db.users.filter((x) => x.id !== id);
        logAudit(u, "delete_user", "user", String(id));
        saveDb();
        sendJson(res, { ok: true });
        return;
      }

      sendJson(res, { error: `Rota não encontrada: /api/${route}` }, 404);
    } catch (err: any) {
      console.error("[local-api]", err);
      sendJson(res, { error: err?.message || "Erro interno na API local." }, 500);
    }
  }

  return {
    name: "theotokos-local-api",
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    },
  };
}
