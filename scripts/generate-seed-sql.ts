import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInitialPublicBootstrap } from "../server/seed-data.ts";
import type { PublicBootstrap } from "../src/types/cms.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const useLocal = process.argv.includes("--from-local");

function sqlStr(val: string | null | undefined): string {
  if (val === null || val === undefined) return "NULL";
  const escaped = val
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/\r/g, "\\r")
    .replace(/\n/g, "\\n");
  return `'${escaped}'`;
}

function sqlJson(val: unknown): string {
  return sqlStr(JSON.stringify(val));
}

function loadSource(): PublicBootstrap {
  if (useLocal) {
    const localPath = join(root, ".local-data", "local-db.json");
    if (!existsSync(localPath)) {
      throw new Error(`Arquivo local não encontrado: ${localPath}`);
    }
    const raw = JSON.parse(readFileSync(localPath, "utf8"));
    console.log("[seed] Exportando estado atual de .local-data/local-db.json...");
    return {
      general: raw.settings.general,
      home: raw.settings.home,
      hubs: raw.settings.hubs,
      liturgical: raw.settings.liturgical,
      menus: raw.menus,
      pages: raw.pages,
      clergy: raw.clergy,
      communities: raw.communities,
      catalog: raw.catalog,
      faq: raw.faq,
      glossary: raw.glossary,
      storeCategories: raw.storeCategories,
      products: raw.products,
    };
  }
  return createInitialPublicBootstrap();
}

const seed = loadSource();

const lines: string[] = [
  "-- =============================================================================",
  "-- Carga Inicial (Seed) — Associação Theotokos Portal Dinâmico & Painel Admin",
  "-- Gerado automaticamente para inicialização do banco MySQL na Hostinger.",
  "-- =============================================================================",
  "SET NAMES utf8mb4;",
  "",
];

const settingsMap: Record<string, unknown> = {
  general: seed.general,
  home: seed.home,
  hubs: seed.hubs,
  liturgical: seed.liturgical,
};

for (const [key, val] of Object.entries(settingsMap)) {
  lines.push(
    `INSERT INTO site_settings (setting_key, setting_value) VALUES (${sqlStr(key)}, ${sqlJson(val)}) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value);`,
  );
}
lines.push("");

seed.menus.forEach((m) => {
  lines.push(
    `INSERT INTO menu_items (id, location, parent_id, label, href, icon, open_in_new_tab, sort_order, visible) VALUES (${m.id}, ${sqlStr(m.location)}, ${m.parentId ?? "NULL"}, ${sqlStr(m.label)}, ${sqlStr(m.href)}, ${sqlStr(m.icon)}, ${m.openInNewTab ? 1 : 0}, ${m.sortOrder}, ${m.visible ? 1 : 0}) ON DUPLICATE KEY UPDATE location = VALUES(location), parent_id = VALUES(parent_id), label = VALUES(label), href = VALUES(href), icon = VALUES(icon), open_in_new_tab = VALUES(open_in_new_tab), sort_order = VALUES(sort_order), visible = VALUES(visible);`,
  );
});
lines.push("");

seed.pages.forEach((p) => {
  lines.push(
    `INSERT INTO pages (path, kicker, title, intro, description, cover_image, category, sections_json, related_json, published, sort_order) VALUES (${sqlStr(p.path)}, ${sqlStr(p.kicker)}, ${sqlStr(p.title)}, ${sqlStr(p.intro)}, ${sqlStr(p.description)}, ${sqlStr(p.coverImage)}, ${sqlStr(p.category)}, ${sqlJson(p.sections)}, ${sqlJson(p.related)}, ${p.published ? 1 : 0}, ${p.sortOrder}) ON DUPLICATE KEY UPDATE kicker = VALUES(kicker), title = VALUES(title), intro = VALUES(intro), description = VALUES(description), cover_image = VALUES(cover_image), category = VALUES(category), sections_json = VALUES(sections_json), related_json = VALUES(related_json), published = VALUES(published), sort_order = VALUES(sort_order);`,
  );
});
lines.push("");

seed.clergy.forEach((c) => {
  lines.push(
    `INSERT INTO clergy (slug, name, role, category, image, summary, facts_json, sections_json, gallery_json, timeline_json, sort_order, visible) VALUES (${sqlStr(c.slug)}, ${sqlStr(c.name)}, ${sqlStr(c.role)}, ${sqlStr(c.category)}, ${sqlStr(c.image)}, ${sqlStr(c.summary)}, ${sqlJson(c.facts)}, ${sqlJson(c.sections)}, ${sqlJson(c.gallery)}, ${sqlJson(c.timeline)}, ${c.sortOrder}, ${c.visible ? 1 : 0}) ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), image = VALUES(image), summary = VALUES(summary);`,
  );
});
lines.push("");

seed.communities.forEach((c) => {
  lines.push(
    `INSERT INTO communities (slug, name, city, state, state_name, address, cep, phone, whatsapp, email, clergy, clergy_href, patron, schedule_note, photos_json, maps_query, summary, pending_official_json, sort_order, visible) VALUES (${sqlStr(c.slug)}, ${sqlStr(c.name)}, ${sqlStr(c.city)}, ${sqlStr(c.state)}, ${sqlStr(c.stateName)}, ${sqlStr(c.address)}, ${sqlStr(c.cep)}, ${sqlStr(c.phone)}, ${sqlStr(c.whatsapp)}, ${sqlStr(c.email)}, ${sqlStr(c.clergy)}, ${sqlStr(c.clergyHref)}, ${sqlStr(c.patron)}, ${sqlStr(c.scheduleNote)}, ${sqlJson(c.photos)}, ${sqlStr(c.mapsQuery)}, ${sqlStr(c.summary)}, ${sqlJson(c.pendingOfficial)}, ${c.sortOrder}, ${c.visible ? 1 : 0}) ON DUPLICATE KEY UPDATE name = VALUES(name);`,
  );
});
lines.push("");

seed.catalog.forEach((c) => {
  lines.push(
    `INSERT INTO catalog_items (kind, slug, category, title, summary, body_json, href, image, event_date, author, youtube_id, file_url, featured, sort_order, visible) VALUES (${sqlStr(c.kind)}, ${sqlStr(c.slug)}, ${sqlStr(c.category)}, ${sqlStr(c.title)}, ${sqlStr(c.summary)}, ${sqlJson(c.body)}, ${sqlStr(c.href)}, ${sqlStr(c.image)}, ${sqlStr(c.eventDate)}, ${sqlStr(c.author)}, ${sqlStr(c.youtubeId)}, ${sqlStr(c.fileUrl)}, ${c.featured ? 1 : 0}, ${c.sortOrder}, ${c.visible ? 1 : 0});`,
  );
});
lines.push("");

seed.faq.forEach((f) => {
  lines.push(
    `INSERT INTO faq_items (question, answer, href, sort_order, visible) VALUES (${sqlStr(f.question)}, ${sqlStr(f.answer)}, ${sqlStr(f.href)}, ${f.sortOrder}, ${f.visible ? 1 : 0});`,
  );
});
lines.push("");

seed.glossary.forEach((g) => {
  lines.push(
    `INSERT INTO glossary_terms (term, definition, href, sort_order, visible) VALUES (${sqlStr(g.term)}, ${sqlStr(g.definition)}, ${sqlStr(g.href)}, ${g.sortOrder}, ${g.visible ? 1 : 0});`,
  );
});
lines.push("");

seed.storeCategories.forEach((sc) => {
  lines.push(
    `INSERT INTO store_categories (slug, label, sort_order) VALUES (${sqlStr(sc.slug)}, ${sqlStr(sc.label)}, ${sc.sortOrder}) ON DUPLICATE KEY UPDATE label = VALUES(label);`,
  );
});
lines.push("");

seed.products.forEach((p) => {
  const priceSql = p.price !== null && p.price !== undefined ? Number(p.price).toFixed(2) : "NULL";
  lines.push(
    `INSERT INTO store_products (slug, name, subtitle, category, badge, image, price, summary, description_json, details_json, active, sort_order) VALUES (${sqlStr(p.slug)}, ${sqlStr(p.name)}, ${sqlStr(p.subtitle)}, ${sqlStr(p.category)}, ${sqlStr(p.badge)}, ${sqlStr(p.image)}, ${priceSql}, ${sqlStr(p.summary)}, ${sqlJson(p.description)}, ${sqlJson(p.details)}, ${p.active ? 1 : 0}, ${p.sortOrder}) ON DUPLICATE KEY UPDATE name = VALUES(name);`,
  );
});
lines.push("");

writeFileSync(join(root, "database", "seed.sql"), lines.join("\n"), "utf8");
console.log(`[seed] Gerado database/seed.sql com ${lines.length} linhas.`);
