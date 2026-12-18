import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import pool, { isDbConfigured, runSqlScript } from "../db.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "..");
const distDir = join(rootDir, "dist");
const uploadsDir = process.env.UPLOADS_DIR ? resolve(process.env.UPLOADS_DIR) : join(rootDir, "uploads");
const PORT = Number(process.env.PORT || 3000);

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

// =============================================================================
// CRYPTO & HELPERS
// =============================================================================

function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

function verifyPassword(password, stored) {
  if (!stored || typeof stored !== "string") return false;
  const clean = stored.startsWith("scrypt:") ? stored.slice(7) : stored;
  const [salt, key] = clean.split(":");
  if (!salt || !key) return false;
  const derived = scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, "hex");
  if (derived.length !== keyBuf.length) return false;
  return timingSafeEqual(derived, keyBuf);
}

function safeJsonParse(raw, fallback = []) {
  if (!raw) return fallback;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function jsonCol(val) {
  return JSON.stringify(val ?? []);
}

function normalizePath(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "/";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const withSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return withSlash.length > 1 ? withSlash.replace(/\/+$/, "") : "/";
}

function slugify(input) {
  return (
    String(input || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || `item-${Date.now()}`
  );
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const map = {};
  for (const pair of header.split(";")) {
    const idx = pair.indexOf("=");
    if (idx > 0) {
      map[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
    }
  }
  return map;
}

function readRawBody(req, maxBytes = 25 * 1024 * 1024) {
  return new Promise((resolveBuf, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload excede o limite permitido."));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolveBuf(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function readJsonBody(req) {
  const buf = await readRawBody(req, 5 * 1024 * 1024);
  if (!buf.length) return {};
  try {
    const parsed = JSON.parse(buf.toString("utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function sendJson(res, data, status = 200) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  res.end(JSON.stringify(data));
}

function isSecureRequest(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return proto === "https" || Boolean(req.socket?.encrypted);
}

function buildCookie(token, maxAgeSeconds, req) {
  const parts = [
    `th_session=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isSecureRequest(req)) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

function parseMultipartSingleFile(raw, contentType) {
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
    const bodyEnd = nextBoundary - 2;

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

function formatDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val.toISOString().replace("T", " ").slice(0, 19);
  return String(val);
}

// =============================================================================
// ROW MAPPERS (100% compatível com src/types/cms.ts)
// =============================================================================

const Mappers = {
  menu: (r) => ({
    id: Number(r.id),
    location: r.location,
    parentId: r.parent_id !== null && r.parent_id !== undefined ? Number(r.parent_id) : null,
    label: r.label,
    href: r.href,
    icon: r.icon,
    openInNewTab: Boolean(r.open_in_new_tab),
    sortOrder: Number(r.sort_order),
    visible: Boolean(r.visible),
  }),
  page: (r) => ({
    id: Number(r.id),
    path: r.path,
    kicker: r.kicker,
    title: r.title,
    intro: r.intro,
    description: r.description,
    coverImage: r.cover_image,
    category: r.category,
    sections: safeJsonParse(r.sections_json, []),
    related: safeJsonParse(r.related_json, []),
    published: Boolean(r.published),
    sortOrder: Number(r.sort_order),
    updatedAt: formatDate(r.updated_at),
  }),
  clergy: (r) => ({
    id: Number(r.id),
    slug: r.slug,
    name: r.name,
    role: r.role,
    category: r.category,
    image: r.image,
    summary: r.summary,
    facts: safeJsonParse(r.facts_json, []),
    sections: safeJsonParse(r.sections_json, []),
    gallery: safeJsonParse(r.gallery_json, []),
    timeline: safeJsonParse(r.timeline_json, []),
    sortOrder: Number(r.sort_order),
    visible: Boolean(r.visible),
  }),
  community: (r) => ({
    id: Number(r.id),
    slug: r.slug,
    name: r.name,
    city: r.city,
    state: r.state,
    stateName: r.state_name,
    address: r.address,
    cep: r.cep,
    phone: r.phone,
    whatsapp: r.whatsapp,
    email: r.email,
    clergy: r.clergy,
    clergyHref: r.clergy_href,
    patron: r.patron,
    scheduleNote: r.schedule_note,
    photos: safeJsonParse(r.photos_json, []),
    mapsQuery: r.maps_query,
    summary: r.summary,
    pendingOfficial: safeJsonParse(r.pending_official_json, []),
    sortOrder: Number(r.sort_order),
    visible: Boolean(r.visible),
  }),
  catalog: (r) => ({
    id: Number(r.id),
    kind: r.kind,
    slug: r.slug,
    category: r.category,
    title: r.title,
    summary: r.summary,
    body: safeJsonParse(r.body_json, []),
    href: r.href,
    image: r.image,
    eventDate: r.event_date,
    author: r.author,
    youtubeId: r.youtube_id,
    fileUrl: r.file_url,
    featured: Boolean(r.featured),
    sortOrder: Number(r.sort_order),
    visible: Boolean(r.visible),
  }),
  faq: (r) => ({
    id: Number(r.id),
    question: r.question,
    answer: r.answer,
    href: r.href,
    sortOrder: Number(r.sort_order),
    visible: Boolean(r.visible),
  }),
  glossary: (r) => ({
    id: Number(r.id),
    term: r.term,
    definition: r.definition,
    href: r.href,
    sortOrder: Number(r.sort_order),
    visible: Boolean(r.visible),
  }),
  storeCategory: (r) => ({
    id: Number(r.id),
    slug: r.slug,
    label: r.label,
    sortOrder: Number(r.sort_order),
  }),
  product: (r) => ({
    id: Number(r.id),
    slug: r.slug,
    name: r.name,
    subtitle: r.subtitle,
    category: r.category,
    badge: r.badge,
    image: r.image,
    price: r.price !== null && r.price !== undefined ? Number(r.price) : null,
    summary: r.summary,
    description: safeJsonParse(r.description_json, []),
    details: safeJsonParse(r.details_json, []),
    active: Boolean(r.active),
    sortOrder: Number(r.sort_order),
  }),
  prayer: (r) => ({
    id: Number(r.id),
    name: r.name,
    city: r.city,
    request: r.request,
    publicId: Boolean(r.public_id),
    status: r.status,
    createdAt: formatDate(r.created_at),
  }),
  vocational: (r) => ({
    id: Number(r.id),
    name: r.name,
    whatsapp: r.whatsapp,
    phone: r.phone,
    email: r.email,
    message: r.message,
    status: r.status,
    createdAt: formatDate(r.created_at),
  }),
  user: (r) => ({
    id: Number(r.id),
    name: r.name,
    email: r.email,
    role: r.role,
    active: Boolean(r.active),
    lastLoginAt: formatDate(r.last_login_at),
    createdAt: formatDate(r.created_at),
  }),
  audit: (r) => ({
    id: Number(r.id),
    userId: r.user_id !== null && r.user_id !== undefined ? Number(r.user_id) : null,
    userName: r.user_name,
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    details: r.details,
    createdAt: formatDate(r.created_at),
  }),
};

// =============================================================================
// DB BOOTSTRAP (Schema + Seed + Admin inicial automático)
// =============================================================================

let dbReady = false;
let dbInitPromise = null;

async function ensureDbReady() {
  if (!isDbConfigured || !pool) return false;
  if (dbReady) return true;
  if (dbInitPromise) return dbInitPromise;

  dbInitPromise = (async () => {
    try {
      const schemaPath = join(rootDir, "database", "schema.sql");
      const seedPath = join(rootDir, "database", "seed.sql");

      if (existsSync(schemaPath)) {
        await runSqlScript(readFileSync(schemaPath, "utf8"));
      }

      const [settingsCountRows] = await pool.query("SELECT COUNT(*) AS total FROM site_settings");
      if (Number(settingsCountRows[0]?.total || 0) === 0 && existsSync(seedPath)) {
        console.log("[db] Populando banco de dados inicial a partir de database/seed.sql...");
        await runSqlScript(readFileSync(seedPath, "utf8"));
        console.log("[db] Conteúdo inicial importado com sucesso.");
      }

      const [usersCountRows] = await pool.query("SELECT COUNT(*) AS total FROM users");
      if (Number(usersCountRows[0]?.total || 0) === 0) {
        const adminName = process.env.ADMIN_NAME || "Administrador Geral";
        const adminEmail = (process.env.ADMIN_EMAIL || "admin@theotokos.com.br").trim().toLowerCase();
        const adminPass = process.env.ADMIN_PASSWORD || "Theotokos@2026";
        await pool.query(
          "INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, 'admin', 1)",
          [adminName, adminEmail, hashPassword(adminPass)],
        );
        console.log(`[db] Usuário administrador inicial criado: ${adminEmail}`);
      }

      dbReady = true;
      return true;
    } catch (err) {
      console.error("[db] Falha ao inicializar MySQL:", err.message || err);
      dbInitPromise = null;
      return false;
    }
  })();

  return dbInitPromise;
}

// =============================================================================
// DB HELPERS
// =============================================================================

async function getSetting(key, fallback = {}) {
  const [rows] = await pool.query("SELECT setting_value FROM site_settings WHERE setting_key = ? LIMIT 1", [key]);
  if (!rows.length) return fallback;
  return safeJsonParse(rows[0].setting_value, fallback);
}

async function saveSetting(key, value) {
  await pool.query(
    `INSERT INTO site_settings (setting_key, setting_value) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
    [key, JSON.stringify(value)],
  );
}

async function logAudit(user, action, entityType, entityId = null, details = null) {
  try {
    await pool.query(
      "INSERT INTO audit_logs (user_id, user_name, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)",
      [user?.id ?? null, user?.name ?? "Sistema", action, entityType, entityId, details],
    );
  } catch {
    // Não interrompe fluxo principal
  }
}

async function currentUser(req) {
  const token = parseCookies(req).th_session;
  if (!token) return null;
  const hash = createHash("sha256").update(token).digest("hex");
  const [rows] = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.active, u.last_login_at, u.created_at
     FROM auth_sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > NOW() AND u.active = 1
     LIMIT 1`,
    [hash],
  );
  return rows.length ? Mappers.user(rows[0]) : null;
}

async function requireRole(req, res, allowedRoles) {
  const user = await currentUser(req);
  if (!user) {
    sendJson(res, { error: "Sessão expirada ou não autenticada." }, 401);
    return null;
  }
  if (!allowedRoles.includes(user.role)) {
    sendJson(res, { error: "Você não possui permissão para realizar esta ação." }, 403);
    return null;
  }
  return user;
}

function clientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket?.remoteAddress || "0.0.0.0";
}

// =============================================================================
// API ROUTER (/api/*)
// =============================================================================

async function handleApi(req, res, urlObj) {
  const method = (req.method || "GET").toUpperCase();
  if (method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  const route = urlObj.pathname.replace(/^\/api\/?/, "").replace(/\/+$/, "");

  if (route === "health" && method === "GET") {
    const ready = await ensureDbReady();
    sendJson(res, { ok: true, db: ready });
    return;
  }

  const ready = await ensureDbReady();
  if (!ready || !pool) {
    sendJson(res, { error: "Banco de dados MySQL ainda não conectado. Verifique DATABASE_URL na Hostinger." }, 503);
    return;
  }

  try {
    // -------------------------------------------------------------------------
    // AUTH
    // -------------------------------------------------------------------------
    if (route === "auth/me" && method === "GET") {
      sendJson(res, { user: await currentUser(req) });
      return;
    }

    if (route === "auth/login" && method === "POST") {
      const ip = clientIp(req).slice(0, 64);
      const [attemptRows] = await pool.query(
        "SELECT COUNT(*) AS total FROM login_attempts WHERE ip_address = ? AND attempted_at > (NOW() - INTERVAL 15 MINUTE)",
        [ip],
      );
      if (Number(attemptRows[0]?.total || 0) >= 10) {
        sendJson(res, { error: "Muitas tentativas de login. Aguarde 15 minutos e tente novamente." }, 429);
        return;
      }

      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");

      const [rows] = await pool.query("SELECT * FROM users WHERE email = ? LIMIT 1", [email]);
      const row = rows[0];
      if (!row || !row.active || !verifyPassword(password, row.password_hash)) {
        await pool.query("INSERT INTO login_attempts (ip_address, email) VALUES (?, ?)", [ip, email]);
        sendJson(res, { error: "E-mail ou senha inválidos." }, 401);
        return;
      }

      await pool.query("DELETE FROM login_attempts WHERE ip_address = ?", [ip]);
      await pool.query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [row.id]);

      const token = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      const ua = String(req.headers["user-agent"] || "").slice(0, 250);
      await pool.query(
        "INSERT INTO auth_sessions (token_hash, user_id, ip_address, user_agent, expires_at) VALUES (?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))",
        [tokenHash, row.id, ip, ua],
      );

      const user = Mappers.user(row);
      user.lastLoginAt = new Date().toISOString().replace("T", " ").slice(0, 19);
      await logAudit(user, "login", "user", String(user.id), "Login realizado");
      res.setHeader("Set-Cookie", buildCookie(token, 7 * 86400, req));
      sendJson(res, { user });
      return;
    }

    if (route === "auth/logout" && method === "POST") {
      const token = parseCookies(req).th_session;
      if (token) {
        const hash = createHash("sha256").update(token).digest("hex");
        await pool.query("DELETE FROM auth_sessions WHERE token_hash = ?", [hash]);
      }
      res.setHeader("Set-Cookie", buildCookie("", 0, req));
      sendJson(res, { ok: true });
      return;
    }

    if (route === "auth/password" && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor", "lojista"]);
      if (!u) return;
      const body = await readJsonBody(req);
      const currentPassword = String(body.currentPassword || "");
      const newPassword = String(body.newPassword || "");
      if (newPassword.length < 6) {
        sendJson(res, { error: "A nova senha deve ter no mínimo 6 caracteres." }, 400);
        return;
      }
      const [rows] = await pool.query("SELECT password_hash FROM users WHERE id = ?", [u.id]);
      if (!rows.length || !verifyPassword(currentPassword, rows[0].password_hash)) {
        sendJson(res, { error: "A senha atual está incorreta." }, 400);
        return;
      }
      await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [hashPassword(newPassword), u.id]);
      await logAudit(u, "change_password", "user", String(u.id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // PUBLIC
    // -------------------------------------------------------------------------
    if (route === "public/bootstrap" && method === "GET") {
      const [
        general,
        home,
        hubs,
        liturgical,
        [menusRows],
        [pagesRows],
        [clergyRows],
        [commRows],
        [catalogRows],
        [faqRows],
        [glossaryRows],
        [catRows],
        [prodRows],
      ] = await Promise.all([
        getSetting("general", {}),
        getSetting("home", {}),
        getSetting("hubs", {}),
        getSetting("liturgical", {}),
        pool.query("SELECT * FROM menu_items WHERE visible = 1 ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM pages WHERE published = 1 ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM clergy WHERE visible = 1 ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM communities WHERE visible = 1 ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM catalog_items WHERE visible = 1 ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM faq_items WHERE visible = 1 ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM glossary_terms WHERE visible = 1 ORDER BY term ASC"),
        pool.query("SELECT * FROM store_categories ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM store_products WHERE active = 1 ORDER BY sort_order ASC, id ASC"),
      ]);

      sendJson(res, {
        general,
        home,
        hubs,
        liturgical,
        menus: menusRows.map(Mappers.menu),
        pages: pagesRows.map(Mappers.page),
        clergy: clergyRows.map(Mappers.clergy),
        communities: commRows.map(Mappers.community),
        catalog: catalogRows.map(Mappers.catalog),
        faq: faqRows.map(Mappers.faq),
        glossary: glossaryRows.map(Mappers.glossary),
        storeCategories: catRows.map(Mappers.storeCategory),
        products: prodRows.map(Mappers.product),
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
      const [result] = await pool.query(
        "INSERT INTO prayer_requests (name, city, request, public_id, status) VALUES (?, ?, ?, ?, 'pending')",
        [name, city, requestText, b.publicId ? 1 : 0],
      );
      sendJson(res, { ok: true, id: Number(result.insertId) }, 201);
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
      const [result] = await pool.query(
        "INSERT INTO vocational_messages (name, whatsapp, phone, email, message, status) VALUES (?, ?, ?, ?, ?, 'unread')",
        [
          name,
          String(b.whatsapp || "").trim().slice(0, 40),
          String(b.phone || "").trim().slice(0, 40),
          String(b.email || "").trim().slice(0, 180),
          message,
        ],
      );
      sendJson(res, { ok: true, id: Number(result.insertId) }, 201);
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN DASHBOARD & UPLOAD
    // -------------------------------------------------------------------------
    if (route === "admin/dashboard" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor", "lojista"]);
      if (!u) return;

      const countQ = async (sql) => {
        const [r] = await pool.query(sql);
        return Number(r[0]?.c || 0);
      };

      const [
        menus,
        pages,
        clergy,
        communities,
        catalog,
        products,
        faq,
        glossary,
        pendingPrayers,
        unreadVocational,
        users,
        [logsRows],
        [prayersRows],
        [vocRows],
      ] = await Promise.all([
        countQ("SELECT COUNT(*) AS c FROM menu_items"),
        countQ("SELECT COUNT(*) AS c FROM pages"),
        countQ("SELECT COUNT(*) AS c FROM clergy"),
        countQ("SELECT COUNT(*) AS c FROM communities"),
        countQ("SELECT COUNT(*) AS c FROM catalog_items"),
        countQ("SELECT COUNT(*) AS c FROM store_products"),
        countQ("SELECT COUNT(*) AS c FROM faq_items"),
        countQ("SELECT COUNT(*) AS c FROM glossary_terms"),
        countQ("SELECT COUNT(*) AS c FROM prayer_requests WHERE status = 'pending'"),
        countQ("SELECT COUNT(*) AS c FROM vocational_messages WHERE status = 'unread'"),
        countQ("SELECT COUNT(*) AS c FROM users"),
        pool.query("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 15"),
        pool.query("SELECT * FROM prayer_requests ORDER BY id DESC LIMIT 5"),
        pool.query("SELECT * FROM vocational_messages ORDER BY id DESC LIMIT 5"),
      ]);

      sendJson(res, {
        counts: {
          menus,
          pages,
          clergy,
          communities,
          catalog,
          products,
          faq,
          glossary,
          pendingPrayers,
          unreadVocational,
          users,
        },
        recentLogs: logsRows.map(Mappers.audit),
        recentPrayers: prayersRows.map(Mappers.prayer),
        recentVocational: vocRows.map(Mappers.vocational),
      });
      return;
    }

    if (route === "admin/upload" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor", "lojista"]);
      if (!u) return;
      const ct = String(req.headers["content-type"] || "");
      const raw = await readRawBody(req, 22 * 1024 * 1024);
      const parsed = parseMultipartSingleFile(raw, ct);
      if (!parsed) {
        sendJson(res, { error: "Arquivo não encontrado no upload." }, 400);
        return;
      }
      const extMap = {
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
      if (parsed.content.length > 20 * 1024 * 1024) {
        sendJson(res, { error: "O arquivo excede o tamanho máximo de 20 MB." }, 400);
        return;
      }
      const subDir = new Date().toISOString().slice(0, 7);
      const targetDir = join(uploadsDir, subDir);
      mkdirSync(targetDir, { recursive: true });
      const filename = `${randomBytes(12).toString("hex")}.${ext}`;
      writeFileSync(join(targetDir, filename), parsed.content);
      const url = `/uploads/${subDir}/${filename}`;
      await logAudit(u, "upload", "media", filename, url);
      sendJson(res, { url }, 201);
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN SETTINGS
    // -------------------------------------------------------------------------
    if (route === "admin/settings" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor", "lojista"]);
      if (!u) return;
      const [general, home, hubs, liturgical] = await Promise.all([
        getSetting("general", {}),
        getSetting("home", {}),
        getSetting("hubs", {}),
        getSetting("liturgical", {}),
      ]);
      sendJson(res, { general, home, hubs, liturgical });
      return;
    }

    const settingsMatch = /^admin\/settings\/(general|home|hubs|liturgical)$/.exec(route);
    if (settingsMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const key = settingsMatch[1];
      const b = await readJsonBody(req);
      const current = await getSetting(key, {});
      const merged = { ...current, ...b };
      await saveSetting(key, merged);
      await logAudit(u, "update_settings", "settings", key);
      sendJson(res, { ok: true, data: merged });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN MENUS
    // -------------------------------------------------------------------------
    if (route === "admin/menus" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [rows] = await pool.query("SELECT * FROM menu_items ORDER BY location ASC, sort_order ASC, id ASC");
      sendJson(res, { menus: rows.map(Mappers.menu) });
      return;
    }

    if (route === "admin/menus" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const label = String(b.label || "").trim();
      if (!label) {
        sendJson(res, { error: "Informe o nome do menu." }, 400);
        return;
      }
      const href = normalizePath(String(b.href || `/${slugify(label)}`));
      const location = b.location || "header";
      const [countRows] = await pool.query("SELECT COUNT(*) AS c FROM menu_items WHERE location = ?", [location]);
      const sortOrder = Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(countRows[0]?.c || 0) + 1;

      const [resIns] = await pool.query(
        `INSERT INTO menu_items (location, parent_id, label, href, icon, open_in_new_tab, sort_order, visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          location,
          b.parentId ? Number(b.parentId) : null,
          label,
          href,
          String(b.icon || "church"),
          b.openInNewTab ? 1 : 0,
          sortOrder,
          b.visible === false ? 0 : 1,
        ],
      );
      const [menuRows] = await pool.query("SELECT * FROM menu_items WHERE id = ?", [resIns.insertId]);
      const item = Mappers.menu(menuRows[0]);

      let createdPage = null;
      if (b.createPage && href.startsWith("/")) {
        const [existsRows] = await pool.query("SELECT id FROM pages WHERE path = ? LIMIT 1", [href]);
        if (!existsRows.length) {
          const [pCount] = await pool.query("SELECT COUNT(*) AS c FROM pages");
          const sections = [
            {
              title: label,
              body: [
                String(
                  b.pageBody ||
                    `Esta página foi criada dinamicamente junto ao menu "${label}". Edite o texto, adicione seções e imagens pelo painel administrativo.`,
                ),
              ],
            },
          ];
          const [pIns] = await pool.query(
            `INSERT INTO pages (path, kicker, title, intro, description, cover_image, category, sections_json, related_json, published, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, 'institucional', ?, '[]', 1, ?)`,
            [
              href,
              String(b.pageKicker || "Associação Theotokos"),
              String(b.pageTitle || label),
              String(b.pageIntro || `Conteúdo da página ${label}. Edite este texto no painel administrativo.`),
              String(b.pageIntro || `${label} — Associação Theotokos`),
              String(b.pageCoverImage || ""),
              jsonCol(sections),
              Number(pCount[0]?.c || 0) + 1,
            ],
          );
          const [pRows] = await pool.query("SELECT * FROM pages WHERE id = ?", [pIns.insertId]);
          createdPage = Mappers.page(pRows[0]);
        }
      }

      await logAudit(u, "create_menu", "menu", String(item.id), `${item.label} -> ${item.href}`);
      sendJson(res, { item, createdPage }, 201);
      return;
    }

    if (route === "admin/menus/reorder" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const items = Array.isArray(b.items) ? b.items : [];
      for (const entry of items) {
        await pool.query("UPDATE menu_items SET sort_order = ? WHERE id = ?", [
          Number(entry.sortOrder),
          Number(entry.id),
        ]);
      }
      await logAudit(u, "reorder_menus", "menu");
      sendJson(res, { ok: true });
      return;
    }

    const menuIdMatch = /^admin\/menus\/(\d+)$/.exec(route);
    if (menuIdMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(menuIdMatch[1]);
      const [rows] = await pool.query("SELECT * FROM menu_items WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Item de menu não encontrado." }, 404);
        return;
      }
      const cur = Mappers.menu(rows[0]);
      const b = await readJsonBody(req);
      await pool.query(
        `UPDATE menu_items SET location = ?, parent_id = ?, label = ?, href = ?, icon = ?, open_in_new_tab = ?, sort_order = ?, visible = ?
         WHERE id = ?`,
        [
          b.location ?? cur.location,
          b.parentId !== undefined ? (b.parentId ? Number(b.parentId) : null) : cur.parentId,
          b.label !== undefined ? String(b.label).trim() : cur.label,
          b.href !== undefined ? normalizePath(String(b.href)) : cur.href,
          b.icon !== undefined ? String(b.icon) : cur.icon,
          b.openInNewTab !== undefined ? (b.openInNewTab ? 1 : 0) : cur.openInNewTab ? 1 : 0,
          b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          b.visible !== undefined ? (b.visible ? 1 : 0) : cur.visible ? 1 : 0,
          id,
        ],
      );
      const [updated] = await pool.query("SELECT * FROM menu_items WHERE id = ?", [id]);
      const item = Mappers.menu(updated[0]);
      await logAudit(u, "update_menu", "menu", String(id), item.label);
      sendJson(res, { item });
      return;
    }

    if (menuIdMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(menuIdMatch[1]);
      await pool.query("DELETE FROM menu_items WHERE id = ?", [id]);
      await logAudit(u, "delete_menu", "menu", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN PAGES
    // -------------------------------------------------------------------------
    if (route === "admin/pages" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [rows] = await pool.query("SELECT * FROM pages ORDER BY sort_order ASC, id ASC");
      sendJson(res, { pages: rows.map(Mappers.page) });
      return;
    }

    if (route === "admin/pages" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const title = String(b.title || "").trim();
      if (!title) {
        sendJson(res, { error: "Informe o título da página." }, 400);
        return;
      }
      const path = normalizePath(String(b.path || `/${slugify(title)}`));
      const [dup] = await pool.query("SELECT id FROM pages WHERE path = ? LIMIT 1", [path]);
      if (dup.length) {
        sendJson(res, { error: `Já existe uma página com o caminho ${path}.` }, 409);
        return;
      }
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM pages");
      const [ins] = await pool.query(
        `INSERT INTO pages (path, kicker, title, intro, description, cover_image, category, sections_json, related_json, published, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          path,
          String(b.kicker || ""),
          title,
          String(b.intro || ""),
          String(b.description || b.intro || title),
          String(b.coverImage || ""),
          String(b.category || "institucional"),
          jsonCol(Array.isArray(b.sections) ? b.sections : []),
          jsonCol(Array.isArray(b.related) ? b.related : []),
          b.published === false ? 0 : 1,
          Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(cnt[0]?.c || 0) + 1,
        ],
      );
      const [rows] = await pool.query("SELECT * FROM pages WHERE id = ?", [ins.insertId]);
      const page = Mappers.page(rows[0]);
      await logAudit(u, "create_page", "page", String(page.id), page.path);
      sendJson(res, { page }, 201);
      return;
    }

    const pageIdMatch = /^admin\/pages\/(\d+)$/.exec(route);
    if (pageIdMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(pageIdMatch[1]);
      const [rows] = await pool.query("SELECT * FROM pages WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Página não encontrada." }, 404);
        return;
      }
      const cur = Mappers.page(rows[0]);
      const b = await readJsonBody(req);
      const nextPath = b.path !== undefined ? normalizePath(String(b.path)) : cur.path;
      if (nextPath !== cur.path) {
        const [dup] = await pool.query("SELECT id FROM pages WHERE path = ? AND id <> ? LIMIT 1", [nextPath, id]);
        if (dup.length) {
          sendJson(res, { error: `Já existe outra página com o caminho ${nextPath}.` }, 409);
          return;
        }
      }
      await pool.query(
        `UPDATE pages SET path = ?, kicker = ?, title = ?, intro = ?, description = ?, cover_image = ?, category = ?,
         sections_json = ?, related_json = ?, published = ?, sort_order = ? WHERE id = ?`,
        [
          nextPath,
          b.kicker !== undefined ? String(b.kicker) : cur.kicker,
          b.title !== undefined ? String(b.title).trim() : cur.title,
          b.intro !== undefined ? String(b.intro) : cur.intro,
          b.description !== undefined ? String(b.description) : cur.description,
          b.coverImage !== undefined ? String(b.coverImage) : cur.coverImage,
          b.category !== undefined ? String(b.category) : cur.category,
          jsonCol(Array.isArray(b.sections) ? b.sections : cur.sections),
          jsonCol(Array.isArray(b.related) ? b.related : cur.related),
          b.published !== undefined ? (b.published ? 1 : 0) : cur.published ? 1 : 0,
          b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          id,
        ],
      );
      const [updated] = await pool.query("SELECT * FROM pages WHERE id = ?", [id]);
      const page = Mappers.page(updated[0]);
      await logAudit(u, "update_page", "page", String(id), page.path);
      sendJson(res, { page });
      return;
    }

    if (pageIdMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(pageIdMatch[1]);
      await pool.query("DELETE FROM pages WHERE id = ?", [id]);
      await logAudit(u, "delete_page", "page", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN CLERGY
    // -------------------------------------------------------------------------
    if (route === "admin/clergy" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [rows] = await pool.query("SELECT * FROM clergy ORDER BY sort_order ASC, id ASC");
      sendJson(res, { clergy: rows.map(Mappers.clergy) });
      return;
    }

    if (route === "admin/clergy" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const name = String(b.name || "").trim();
      if (!name) {
        sendJson(res, { error: "Informe o nome do membro do clero." }, 400);
        return;
      }
      const slug = slugify(String(b.slug || name));
      const [dup] = await pool.query("SELECT id FROM clergy WHERE slug = ? LIMIT 1", [slug]);
      if (dup.length) {
        sendJson(res, { error: "Já existe um perfil com este slug." }, 409);
        return;
      }
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM clergy");
      const [ins] = await pool.query(
        `INSERT INTO clergy (slug, name, role, category, image, summary, facts_json, sections_json, gallery_json, timeline_json, sort_order, visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          slug,
          name,
          String(b.role || ""),
          b.category || "presbitero",
          String(b.image || "/media/logo-theotokos-card.webp"),
          String(b.summary || ""),
          jsonCol(Array.isArray(b.facts) ? b.facts : []),
          jsonCol(Array.isArray(b.sections) ? b.sections : []),
          jsonCol(Array.isArray(b.gallery) ? b.gallery : []),
          jsonCol(Array.isArray(b.timeline) ? b.timeline : []),
          Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(cnt[0]?.c || 0) + 1,
          b.visible === false ? 0 : 1,
        ],
      );
      const [rows] = await pool.query("SELECT * FROM clergy WHERE id = ?", [ins.insertId]);
      const item = Mappers.clergy(rows[0]);
      await logAudit(u, "create_clergy", "clergy", String(item.id), item.name);
      sendJson(res, { item }, 201);
      return;
    }

    const clergyIdMatch = /^admin\/clergy\/(\d+)$/.exec(route);
    if (clergyIdMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(clergyIdMatch[1]);
      const [rows] = await pool.query("SELECT * FROM clergy WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Perfil do clero não encontrado." }, 404);
        return;
      }
      const cur = Mappers.clergy(rows[0]);
      const b = await readJsonBody(req);
      await pool.query(
        `UPDATE clergy SET slug = ?, name = ?, role = ?, category = ?, image = ?, summary = ?, facts_json = ?, sections_json = ?, gallery_json = ?, timeline_json = ?, sort_order = ?, visible = ?
         WHERE id = ?`,
        [
          b.slug ? slugify(String(b.slug)) : cur.slug,
          b.name !== undefined ? String(b.name).trim() : cur.name,
          b.role !== undefined ? String(b.role) : cur.role,
          b.category ?? cur.category,
          b.image !== undefined ? String(b.image) : cur.image,
          b.summary !== undefined ? String(b.summary) : cur.summary,
          jsonCol(Array.isArray(b.facts) ? b.facts : cur.facts),
          jsonCol(Array.isArray(b.sections) ? b.sections : cur.sections),
          jsonCol(Array.isArray(b.gallery) ? b.gallery : cur.gallery),
          jsonCol(Array.isArray(b.timeline) ? b.timeline : cur.timeline),
          b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          b.visible !== undefined ? (b.visible ? 1 : 0) : cur.visible ? 1 : 0,
          id,
        ],
      );
      const [updated] = await pool.query("SELECT * FROM clergy WHERE id = ?", [id]);
      const item = Mappers.clergy(updated[0]);
      await logAudit(u, "update_clergy", "clergy", String(id), item.name);
      sendJson(res, { item });
      return;
    }

    if (clergyIdMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(clergyIdMatch[1]);
      await pool.query("DELETE FROM clergy WHERE id = ?", [id]);
      await logAudit(u, "delete_clergy", "clergy", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN COMMUNITIES
    // -------------------------------------------------------------------------
    if (route === "admin/communities" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [rows] = await pool.query("SELECT * FROM communities ORDER BY sort_order ASC, id ASC");
      sendJson(res, { communities: rows.map(Mappers.community) });
      return;
    }

    if (route === "admin/communities" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const name = String(b.name || "").trim();
      if (!name) {
        sendJson(res, { error: "Informe o nome da comunidade." }, 400);
        return;
      }
      const slug = slugify(String(b.slug || name));
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM communities");
      const [ins] = await pool.query(
        `INSERT INTO communities (slug, name, city, state, state_name, address, cep, phone, whatsapp, email, clergy, clergy_href, patron, schedule_note, photos_json, maps_query, summary, pending_official_json, sort_order, visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          slug,
          name,
          String(b.city || ""),
          String(b.state || ""),
          String(b.stateName || ""),
          String(b.address || ""),
          String(b.cep || ""),
          String(b.phone || ""),
          String(b.whatsapp || ""),
          String(b.email || ""),
          String(b.clergy || ""),
          String(b.clergyHref || ""),
          String(b.patron || ""),
          String(b.scheduleNote || ""),
          jsonCol(Array.isArray(b.photos) ? b.photos : []),
          String(b.mapsQuery || b.address || ""),
          String(b.summary || ""),
          jsonCol(Array.isArray(b.pendingOfficial) ? b.pendingOfficial : []),
          Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(cnt[0]?.c || 0) + 1,
          b.visible === false ? 0 : 1,
        ],
      );
      const [rows] = await pool.query("SELECT * FROM communities WHERE id = ?", [ins.insertId]);
      const item = Mappers.community(rows[0]);
      await logAudit(u, "create_community", "community", String(item.id), item.name);
      sendJson(res, { item }, 201);
      return;
    }

    const commIdMatch = /^admin\/communities\/(\d+)$/.exec(route);
    if (commIdMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(commIdMatch[1]);
      const [rows] = await pool.query("SELECT * FROM communities WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Comunidade não encontrada." }, 404);
        return;
      }
      const cur = Mappers.community(rows[0]);
      const b = await readJsonBody(req);
      await pool.query(
        `UPDATE communities SET slug = ?, name = ?, city = ?, state = ?, state_name = ?, address = ?, cep = ?, phone = ?, whatsapp = ?, email = ?, clergy = ?, clergy_href = ?, patron = ?, schedule_note = ?, photos_json = ?, maps_query = ?, summary = ?, pending_official_json = ?, sort_order = ?, visible = ?
         WHERE id = ?`,
        [
          b.slug ? slugify(String(b.slug)) : cur.slug,
          b.name !== undefined ? String(b.name).trim() : cur.name,
          b.city !== undefined ? String(b.city) : cur.city,
          b.state !== undefined ? String(b.state) : cur.state,
          b.stateName !== undefined ? String(b.stateName) : cur.stateName,
          b.address !== undefined ? String(b.address) : cur.address,
          b.cep !== undefined ? String(b.cep) : cur.cep,
          b.phone !== undefined ? String(b.phone) : cur.phone,
          b.whatsapp !== undefined ? String(b.whatsapp) : cur.whatsapp,
          b.email !== undefined ? String(b.email) : cur.email,
          b.clergy !== undefined ? String(b.clergy) : cur.clergy,
          b.clergyHref !== undefined ? String(b.clergyHref) : cur.clergyHref,
          b.patron !== undefined ? String(b.patron) : cur.patron,
          b.scheduleNote !== undefined ? String(b.scheduleNote) : cur.scheduleNote,
          jsonCol(Array.isArray(b.photos) ? b.photos : cur.photos),
          b.mapsQuery !== undefined ? String(b.mapsQuery) : cur.mapsQuery,
          b.summary !== undefined ? String(b.summary) : cur.summary,
          jsonCol(Array.isArray(b.pendingOfficial) ? b.pendingOfficial : cur.pendingOfficial),
          b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          b.visible !== undefined ? (b.visible ? 1 : 0) : cur.visible ? 1 : 0,
          id,
        ],
      );
      const [updated] = await pool.query("SELECT * FROM communities WHERE id = ?", [id]);
      const item = Mappers.community(updated[0]);
      await logAudit(u, "update_community", "community", String(id), item.name);
      sendJson(res, { item });
      return;
    }

    if (commIdMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(commIdMatch[1]);
      await pool.query("DELETE FROM communities WHERE id = ?", [id]);
      await logAudit(u, "delete_community", "community", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN CATALOG
    // -------------------------------------------------------------------------
    if (route === "admin/catalog" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [rows] = await pool.query("SELECT * FROM catalog_items ORDER BY sort_order ASC, id DESC");
      sendJson(res, { items: rows.map(Mappers.catalog) });
      return;
    }

    if (route === "admin/catalog" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const title = String(b.title || "").trim();
      if (!title) {
        sendJson(res, { error: "Informe o título da publicação." }, 400);
        return;
      }
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM catalog_items");
      const [ins] = await pool.query(
        `INSERT INTO catalog_items (kind, slug, category, title, summary, body_json, href, image, event_date, author, youtube_id, file_url, featured, sort_order, visible)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          b.kind || "news",
          slugify(String(b.slug || title)),
          String(b.category || "geral"),
          title,
          String(b.summary || ""),
          jsonCol(Array.isArray(b.body) ? b.body : []),
          String(b.href || ""),
          String(b.image || ""),
          String(b.eventDate || ""),
          String(b.author || ""),
          String(b.youtubeId || ""),
          String(b.fileUrl || ""),
          b.featured ? 1 : 0,
          Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(cnt[0]?.c || 0) + 1,
          b.visible === false ? 0 : 1,
        ],
      );
      const [rows] = await pool.query("SELECT * FROM catalog_items WHERE id = ?", [ins.insertId]);
      const item = Mappers.catalog(rows[0]);
      await logAudit(u, "create_catalog", "catalog", String(item.id), `${item.kind}: ${item.title}`);
      sendJson(res, { item }, 201);
      return;
    }

    const catItemMatch = /^admin\/catalog\/(\d+)$/.exec(route);
    if (catItemMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(catItemMatch[1]);
      const [rows] = await pool.query("SELECT * FROM catalog_items WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Publicação não encontrada." }, 404);
        return;
      }
      const cur = Mappers.catalog(rows[0]);
      const b = await readJsonBody(req);
      await pool.query(
        `UPDATE catalog_items SET kind = ?, slug = ?, category = ?, title = ?, summary = ?, body_json = ?, href = ?, image = ?, event_date = ?, author = ?, youtube_id = ?, file_url = ?, featured = ?, sort_order = ?, visible = ?
         WHERE id = ?`,
        [
          b.kind ?? cur.kind,
          b.slug ? slugify(String(b.slug)) : cur.slug,
          b.category !== undefined ? String(b.category) : cur.category,
          b.title !== undefined ? String(b.title).trim() : cur.title,
          b.summary !== undefined ? String(b.summary) : cur.summary,
          jsonCol(Array.isArray(b.body) ? b.body : cur.body),
          b.href !== undefined ? String(b.href) : cur.href,
          b.image !== undefined ? String(b.image) : cur.image,
          b.eventDate !== undefined ? String(b.eventDate) : cur.eventDate,
          b.author !== undefined ? String(b.author) : cur.author,
          b.youtubeId !== undefined ? String(b.youtubeId) : cur.youtubeId,
          b.fileUrl !== undefined ? String(b.fileUrl) : cur.fileUrl,
          b.featured !== undefined ? (b.featured ? 1 : 0) : cur.featured ? 1 : 0,
          b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          b.visible !== undefined ? (b.visible ? 1 : 0) : cur.visible ? 1 : 0,
          id,
        ],
      );
      const [updated] = await pool.query("SELECT * FROM catalog_items WHERE id = ?", [id]);
      const item = Mappers.catalog(updated[0]);
      await logAudit(u, "update_catalog", "catalog", String(id), item.title);
      sendJson(res, { item });
      return;
    }

    if (catItemMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(catItemMatch[1]);
      await pool.query("DELETE FROM catalog_items WHERE id = ?", [id]);
      await logAudit(u, "delete_catalog", "catalog", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN FAQ & GLOSSARY
    // -------------------------------------------------------------------------
    if (route === "admin/faq" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [rows] = await pool.query("SELECT * FROM faq_items ORDER BY sort_order ASC, id ASC");
      sendJson(res, { items: rows.map(Mappers.faq) });
      return;
    }

    if (route === "admin/faq" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM faq_items");
      const [ins] = await pool.query(
        "INSERT INTO faq_items (question, answer, href, sort_order, visible) VALUES (?, ?, ?, ?, ?)",
        [
          String(b.question || "").trim(),
          String(b.answer || "").trim(),
          String(b.href || "").trim(),
          Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(cnt[0]?.c || 0) + 1,
          b.visible === false ? 0 : 1,
        ],
      );
      const [rows] = await pool.query("SELECT * FROM faq_items WHERE id = ?", [ins.insertId]);
      const item = Mappers.faq(rows[0]);
      await logAudit(u, "create_faq", "faq", String(item.id), item.question);
      sendJson(res, { item }, 201);
      return;
    }

    const faqMatch = /^admin\/faq\/(\d+)$/.exec(route);
    if (faqMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(faqMatch[1]);
      const [rows] = await pool.query("SELECT * FROM faq_items WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Pergunta não encontrada." }, 404);
        return;
      }
      const cur = Mappers.faq(rows[0]);
      const b = await readJsonBody(req);
      await pool.query("UPDATE faq_items SET question = ?, answer = ?, href = ?, sort_order = ?, visible = ? WHERE id = ?", [
        b.question !== undefined ? String(b.question).trim() : cur.question,
        b.answer !== undefined ? String(b.answer).trim() : cur.answer,
        b.href !== undefined ? String(b.href).trim() : cur.href,
        b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
        b.visible !== undefined ? (b.visible ? 1 : 0) : cur.visible ? 1 : 0,
        id,
      ]);
      const [updated] = await pool.query("SELECT * FROM faq_items WHERE id = ?", [id]);
      await logAudit(u, "update_faq", "faq", String(id));
      sendJson(res, { item: Mappers.faq(updated[0]) });
      return;
    }

    if (faqMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(faqMatch[1]);
      await pool.query("DELETE FROM faq_items WHERE id = ?", [id]);
      await logAudit(u, "delete_faq", "faq", String(id));
      sendJson(res, { ok: true });
      return;
    }

    if (route === "admin/glossary" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [rows] = await pool.query("SELECT * FROM glossary_terms ORDER BY term ASC");
      sendJson(res, { items: rows.map(Mappers.glossary) });
      return;
    }

    if (route === "admin/glossary" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM glossary_terms");
      const [ins] = await pool.query(
        "INSERT INTO glossary_terms (term, definition, href, sort_order, visible) VALUES (?, ?, ?, ?, ?)",
        [
          String(b.term || "").trim(),
          String(b.definition || "").trim(),
          String(b.href || "").trim(),
          Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(cnt[0]?.c || 0) + 1,
          b.visible === false ? 0 : 1,
        ],
      );
      const [rows] = await pool.query("SELECT * FROM glossary_terms WHERE id = ?", [ins.insertId]);
      const item = Mappers.glossary(rows[0]);
      await logAudit(u, "create_glossary", "glossary", String(item.id), item.term);
      sendJson(res, { item }, 201);
      return;
    }

    const glossaryMatch = /^admin\/glossary\/(\d+)$/.exec(route);
    if (glossaryMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(glossaryMatch[1]);
      const [rows] = await pool.query("SELECT * FROM glossary_terms WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Termo não encontrado." }, 404);
        return;
      }
      const cur = Mappers.glossary(rows[0]);
      const b = await readJsonBody(req);
      await pool.query(
        "UPDATE glossary_terms SET term = ?, definition = ?, href = ?, sort_order = ?, visible = ? WHERE id = ?",
        [
          b.term !== undefined ? String(b.term).trim() : cur.term,
          b.definition !== undefined ? String(b.definition).trim() : cur.definition,
          b.href !== undefined ? String(b.href).trim() : cur.href,
          b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          b.visible !== undefined ? (b.visible ? 1 : 0) : cur.visible ? 1 : 0,
          id,
        ],
      );
      const [updated] = await pool.query("SELECT * FROM glossary_terms WHERE id = ?", [id]);
      await logAudit(u, "update_glossary", "glossary", String(id));
      sendJson(res, { item: Mappers.glossary(updated[0]) });
      return;
    }

    if (glossaryMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(glossaryMatch[1]);
      await pool.query("DELETE FROM glossary_terms WHERE id = ?", [id]);
      await logAudit(u, "delete_glossary", "glossary", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN STORE
    // -------------------------------------------------------------------------
    if (route === "admin/store" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "lojista"]);
      if (!u) return;
      const [[cats], [prods], general] = await Promise.all([
        pool.query("SELECT * FROM store_categories ORDER BY sort_order ASC, id ASC"),
        pool.query("SELECT * FROM store_products ORDER BY sort_order ASC, id ASC"),
        getSetting("general", {}),
      ]);
      sendJson(res, {
        categories: cats.map(Mappers.storeCategory),
        products: prods.map(Mappers.product),
        storeConfig: {
          storeWhatsapp: general.storeWhatsapp || "",
          storeKicker: general.storeKicker || "",
          storeTitle: general.storeTitle || "",
          storeSubtitle: general.storeSubtitle || "",
          storePixKey: general.storePixKey || "",
        },
      });
      return;
    }

    if (route === "admin/store/config" && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "lojista"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const general = await getSetting("general", {});
      for (const k of ["storeWhatsapp", "storeKicker", "storeTitle", "storeSubtitle", "storePixKey"]) {
        if (b[k] !== undefined) general[k] = String(b[k]);
      }
      await saveSetting("general", general);
      await logAudit(u, "update_store_config", "store", "config");
      sendJson(res, { ok: true });
      return;
    }

    if (route === "admin/store/categories" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "lojista"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const label = String(b.label || "").trim();
      const slug = slugify(String(b.slug || label));
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM store_categories");
      const [ins] = await pool.query("INSERT INTO store_categories (slug, label, sort_order) VALUES (?, ?, ?)", [
        slug,
        label,
        Number(cnt[0]?.c || 0) + 1,
      ]);
      const [rows] = await pool.query("SELECT * FROM store_categories WHERE id = ?", [ins.insertId]);
      const item = Mappers.storeCategory(rows[0]);
      await logAudit(u, "create_store_category", "store_category", String(item.id), item.label);
      sendJson(res, { item }, 201);
      return;
    }

    const scDel = /^admin\/store\/categories\/(\d+)$/.exec(route);
    if (scDel && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "lojista"]);
      if (!u) return;
      const id = Number(scDel[1]);
      await pool.query("DELETE FROM store_categories WHERE id = ?", [id]);
      await logAudit(u, "delete_store_category", "store_category", String(id));
      sendJson(res, { ok: true });
      return;
    }

    if (route === "admin/store/products" && method === "POST") {
      const u = await requireRole(req, res, ["admin", "lojista"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const name = String(b.name || "").trim();
      const [cnt] = await pool.query("SELECT COUNT(*) AS c FROM store_products");
      const priceVal = b.price !== null && b.price !== "" && b.price !== undefined ? Number(b.price) : null;
      const [ins] = await pool.query(
        `INSERT INTO store_products (slug, name, subtitle, category, badge, image, price, summary, description_json, details_json, active, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          slugify(String(b.slug || name)),
          name,
          String(b.subtitle || ""),
          String(b.category || "livros"),
          String(b.badge || ""),
          String(b.image || "/media/logo-theotokos-card.webp"),
          priceVal,
          String(b.summary || ""),
          jsonCol(Array.isArray(b.description) ? b.description : []),
          jsonCol(Array.isArray(b.details) ? b.details : []),
          b.active === false ? 0 : 1,
          Number.isFinite(Number(b.sortOrder)) ? Number(b.sortOrder) : Number(cnt[0]?.c || 0) + 1,
        ],
      );
      const [rows] = await pool.query("SELECT * FROM store_products WHERE id = ?", [ins.insertId]);
      const item = Mappers.product(rows[0]);
      await logAudit(u, "create_product", "product", String(item.id), item.name);
      sendJson(res, { item }, 201);
      return;
    }

    const prodMatch = /^admin\/store\/products\/(\d+)$/.exec(route);
    if (prodMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "lojista"]);
      if (!u) return;
      const id = Number(prodMatch[1]);
      const [rows] = await pool.query("SELECT * FROM store_products WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Produto não encontrado." }, 404);
        return;
      }
      const cur = Mappers.product(rows[0]);
      const b = await readJsonBody(req);
      const nextPrice = b.price === "" || b.price === null ? null : b.price !== undefined ? Number(b.price) : cur.price;
      await pool.query(
        `UPDATE store_products SET slug = ?, name = ?, subtitle = ?, category = ?, badge = ?, image = ?, price = ?, summary = ?, description_json = ?, details_json = ?, active = ?, sort_order = ?
         WHERE id = ?`,
        [
          b.slug ? slugify(String(b.slug)) : cur.slug,
          b.name !== undefined ? String(b.name).trim() : cur.name,
          b.subtitle !== undefined ? String(b.subtitle) : cur.subtitle,
          b.category !== undefined ? String(b.category) : cur.category,
          b.badge !== undefined ? String(b.badge) : cur.badge,
          b.image !== undefined ? String(b.image) : cur.image,
          nextPrice,
          b.summary !== undefined ? String(b.summary) : cur.summary,
          jsonCol(Array.isArray(b.description) ? b.description : cur.description),
          jsonCol(Array.isArray(b.details) ? b.details : cur.details),
          b.active !== undefined ? (b.active ? 1 : 0) : cur.active ? 1 : 0,
          b.sortOrder !== undefined ? Number(b.sortOrder) : cur.sortOrder,
          id,
        ],
      );
      const [updated] = await pool.query("SELECT * FROM store_products WHERE id = ?", [id]);
      const item = Mappers.product(updated[0]);
      await logAudit(u, "update_product", "product", String(id), item.name);
      sendJson(res, { item });
      return;
    }

    if (prodMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "lojista"]);
      if (!u) return;
      const id = Number(prodMatch[1]);
      await pool.query("DELETE FROM store_products WHERE id = ?", [id]);
      await logAudit(u, "delete_product", "product", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN REQUESTS
    // -------------------------------------------------------------------------
    if (route === "admin/requests" && method === "GET") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const [[prayers], [vocational]] = await Promise.all([
        pool.query("SELECT * FROM prayer_requests ORDER BY id DESC"),
        pool.query("SELECT * FROM vocational_messages ORDER BY id DESC"),
      ]);
      sendJson(res, {
        prayers: prayers.map(Mappers.prayer),
        vocational: vocational.map(Mappers.vocational),
      });
      return;
    }

    const prayerMatch = /^admin\/prayer-requests\/(\d+)$/.exec(route);
    if (prayerMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(prayerMatch[1]);
      const b = await readJsonBody(req);
      if (b.status) {
        await pool.query("UPDATE prayer_requests SET status = ? WHERE id = ?", [String(b.status), id]);
      }
      const [rows] = await pool.query("SELECT * FROM prayer_requests WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Pedido não encontrado." }, 404);
        return;
      }
      const item = Mappers.prayer(rows[0]);
      await logAudit(u, "update_prayer", "prayer_request", String(id), item.status);
      sendJson(res, { item });
      return;
    }

    if (prayerMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(prayerMatch[1]);
      await pool.query("DELETE FROM prayer_requests WHERE id = ?", [id]);
      await logAudit(u, "delete_prayer", "prayer_request", String(id));
      sendJson(res, { ok: true });
      return;
    }

    const vocMatch = /^admin\/vocational\/(\d+)$/.exec(route);
    if (vocMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(vocMatch[1]);
      const b = await readJsonBody(req);
      if (b.status) {
        await pool.query("UPDATE vocational_messages SET status = ? WHERE id = ?", [String(b.status), id]);
      }
      const [rows] = await pool.query("SELECT * FROM vocational_messages WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Mensagem não encontrada." }, 404);
        return;
      }
      const item = Mappers.vocational(rows[0]);
      await logAudit(u, "update_vocational", "vocational", String(id), item.status);
      sendJson(res, { item });
      return;
    }

    if (vocMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin", "editor"]);
      if (!u) return;
      const id = Number(vocMatch[1]);
      await pool.query("DELETE FROM vocational_messages WHERE id = ?", [id]);
      await logAudit(u, "delete_vocational", "vocational", String(id));
      sendJson(res, { ok: true });
      return;
    }

    // -------------------------------------------------------------------------
    // ADMIN USERS & AUDIT
    // -------------------------------------------------------------------------
    if (route === "admin/users" && method === "GET") {
      const u = await requireRole(req, res, ["admin"]);
      if (!u) return;
      const [[users], [logs]] = await Promise.all([
        pool.query("SELECT * FROM users ORDER BY id ASC"),
        pool.query("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 80"),
      ]);
      sendJson(res, {
        users: users.map(Mappers.user),
        auditLogs: logs.map(Mappers.audit),
      });
      return;
    }

    if (route === "admin/users" && method === "POST") {
      const u = await requireRole(req, res, ["admin"]);
      if (!u) return;
      const b = await readJsonBody(req);
      const name = String(b.name || "").trim();
      const email = String(b.email || "").trim().toLowerCase();
      const password = String(b.password || "");
      const role = ["admin", "editor", "lojista"].includes(b.role) ? b.role : "editor";
      if (!name || !email || password.length < 6) {
        sendJson(res, { error: "Informe nome, e-mail e senha (mínimo 6 caracteres)." }, 400);
        return;
      }
      const [dup] = await pool.query("SELECT id FROM users WHERE email = ? LIMIT 1", [email]);
      if (dup.length) {
        sendJson(res, { error: "Já existe um usuário com este e-mail." }, 409);
        return;
      }
      const [ins] = await pool.query(
        "INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1)",
        [name, email, hashPassword(password), role],
      );
      const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [ins.insertId]);
      const created = Mappers.user(rows[0]);
      await logAudit(u, "create_user", "user", String(created.id), `${created.email} (${created.role})`);
      sendJson(res, { user: created }, 201);
      return;
    }

    const userIdMatch = /^admin\/users\/(\d+)$/.exec(route);
    if (userIdMatch && method === "PUT") {
      const u = await requireRole(req, res, ["admin"]);
      if (!u) return;
      const id = Number(userIdMatch[1]);
      const [rows] = await pool.query("SELECT * FROM users WHERE id = ?", [id]);
      if (!rows.length) {
        sendJson(res, { error: "Usuário não encontrado." }, 404);
        return;
      }
      const cur = rows[0];
      const b = await readJsonBody(req);
      const nextName = b.name ? String(b.name).trim() : cur.name;
      const nextRole = ["admin", "editor", "lojista"].includes(b.role) ? b.role : cur.role;
      const nextActive = b.active !== undefined ? (b.active ? 1 : 0) : cur.active;

      if (b.password && String(b.password).length >= 6) {
        await pool.query("UPDATE users SET name = ?, role = ?, active = ?, password_hash = ? WHERE id = ?", [
          nextName,
          nextRole,
          nextActive,
          hashPassword(String(b.password)),
          id,
        ]);
      } else {
        await pool.query("UPDATE users SET name = ?, role = ?, active = ? WHERE id = ?", [
          nextName,
          nextRole,
          nextActive,
          id,
        ]);
      }
      const [updated] = await pool.query("SELECT * FROM users WHERE id = ?", [id]);
      const user = Mappers.user(updated[0]);
      await logAudit(u, "update_user", "user", String(id), user.email);
      sendJson(res, { user });
      return;
    }

    if (userIdMatch && method === "DELETE") {
      const u = await requireRole(req, res, ["admin"]);
      if (!u) return;
      const id = Number(userIdMatch[1]);
      if (id === u.id) {
        sendJson(res, { error: "Você não pode excluir seu próprio usuário." }, 400);
        return;
      }
      await pool.query("DELETE FROM users WHERE id = ?", [id]);
      await logAudit(u, "delete_user", "user", String(id));
      sendJson(res, { ok: true });
      return;
    }

    sendJson(res, { error: `Rota não encontrada: /api/${route}` }, 404);
  } catch (err) {
    console.error("[prod-api]", err);
    sendJson(res, { error: err?.message || "Erro interno na API." }, 500);
  }
}

// =============================================================================
// VATICAN NEWS PROXY (/vatican-article.php)
// =============================================================================

async function handleVaticanProxy(res, urlObj) {
  const href = urlObj.searchParams.get("url") || "";
  if (!/^https:\/\/www\.vaticannews\.va\/pt\/[A-Za-z0-9_./-]+\.html$/i.test(href)) {
    sendJson(res, { paragraphs: [] }, 400);
    return;
  }
  try {
    const response = await fetch(href, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; AssociacaoTheotokos/1.0)" },
    });
    const html = response.ok ? await response.text() : "";
    sendJson(res, { html }, 200);
  } catch {
    sendJson(res, { paragraphs: [] }, 502);
  }
}

// =============================================================================
// STATIC FILE SERVER (dist/ + uploads/ + SPA Fallback)
// =============================================================================

function streamFile(req, res, filePath, cacheControl) {
  const stat = statSync(filePath);
  const ext = extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";

  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");
  if (cacheControl) {
    res.setHeader("Cache-Control", cacheControl);
  }

  const range = req.headers.range;
  if (range && stat.size > 0) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.statusCode = 206;
        res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
        res.setHeader("Content-Length", end - start + 1);
        createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.statusCode = 200;
  res.setHeader("Content-Length", stat.size);
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  createReadStream(filePath).pipe(res);
}

function safeResolve(baseDir, relPath) {
  const decoded = decodeURIComponent(relPath).replace(/^\/+/, "");
  const full = resolve(baseDir, decoded);
  if (full !== baseDir && !full.startsWith(baseDir + "/")) {
    return null;
  }
  return full;
}

function serveStaticOrSpa(req, res, urlObj) {
  const pathname = urlObj.pathname;

  // 1. Uploads persistentes (/uploads/*)
  if (pathname.startsWith("/uploads/")) {
    const rel = pathname.slice("/uploads/".length);
    const uploadPath = safeResolve(uploadsDir, rel);
    if (uploadPath && existsSync(uploadPath) && statSync(uploadPath).isFile()) {
      streamFile(req, res, uploadPath, "public, max-age=31536000");
      return;
    }
    const distUpload = safeResolve(join(distDir, "uploads"), rel);
    if (distUpload && existsSync(distUpload) && statSync(distUpload).isFile()) {
      streamFile(req, res, distUpload, "public, max-age=31536000");
      return;
    }
    res.statusCode = 404;
    res.end("Not Found");
    return;
  }

  // 2. Arquivos estáticos de dist/
  if (pathname !== "/") {
    const candidate = safeResolve(distDir, pathname);
    if (candidate && existsSync(candidate) && statSync(candidate).isFile()) {
      const isImmutable = pathname.startsWith("/assets/");
      streamFile(req, res, candidate, isImmutable ? "public, max-age=31536000, immutable" : "public, max-age=3600");
      return;
    }
  }

  // 3. SPA fallback (dist/index.html)
  const indexPath = join(distDir, "index.html");
  if (!existsSync(indexPath)) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Build não encontrado (dist/index.html). Execute npm run build.");
    return;
  }
  streamFile(req, res, indexPath, "no-cache, no-store, must-revalidate");
}

// =============================================================================
// HTTP SERVER
// =============================================================================

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (urlObj.pathname.startsWith("/api/")) {
      await handleApi(req, res, urlObj);
      return;
    }
    if (urlObj.pathname === "/vatican-article.php") {
      await handleVaticanProxy(res, urlObj);
      return;
    }
    serveStaticOrSpa(req, res, urlObj);
  } catch (err) {
    console.error("[server]", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end("Internal Server Error");
    }
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`[theotokos] Servidor Node.js rodando em http://0.0.0.0:${PORT}`);
  ensureDbReady();
});
