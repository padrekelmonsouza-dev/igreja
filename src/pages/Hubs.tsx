import { HubGrid, PageHero } from "../components/Article";
import { FeaturedPerson } from "../components/FounderSection";
import { normalizePagePath, useSite } from "../contexts/SiteContext";

function useDynamicHubItems(hubPath: "/igreja" | "/ortodoxia", fallbackItems: { href: string; title: string; text: string }[]) {
  const { data, menusByLocation, getPage } = useSite();
  const headerMenus = menusByLocation("header");
  const normalizedHub = normalizePagePath(hubPath);
  const currentMenu = headerMenus.find((m) => normalizePagePath(m.href) === normalizedHub);
  const fallbackByHref = new Map(fallbackItems.map((item) => [normalizePagePath(item.href), item]));

  const describeMenu = (href: string, label: string) => {
    const clean = normalizePagePath(href);
    const page = getPage(clean);
    if (page?.intro?.trim()) return page.intro.trim();
    if (page?.description?.trim()) return page.description.trim();
    const hubFallback = fallbackByHref.get(clean);
    if (hubFallback?.text) return hubFallback.text;
    const anyMenuFallback = [...data.menus].find((m) => normalizePagePath(m.href) === clean);
    if (anyMenuFallback) return `Acesse a seção ${anyMenuFallback.label}.`;
    return `Acesse ${label}.`;
  };

  // 1. Se o item de menu deste hub tiver submenus cadastrados, exibe os submenus
  if (currentMenu) {
    const children = headerMenus.filter((m) => m.parentId === currentMenu.id);
    if (children.length > 0) {
      return {
        hubLabel: currentMenu.label,
        items: children.map((m) => ({
          href: m.href,
          title: m.label,
          text: describeMenu(m.href, m.label),
          openInNewTab: m.openInNewTab,
        })),
      };
    }
  }

  // 2. Para /igreja (hub principal), reflete todos os itens visíveis do menu principal (exceto Início e o próprio hub)
  if (hubPath === "/igreja") {
    const topLevelMenus = headerMenus.filter(
      (m) => m.parentId === null && normalizePagePath(m.href) !== "/" && normalizePagePath(m.href) !== normalizedHub,
    );
    if (topLevelMenus.length > 0) {
      return {
        hubLabel: currentMenu?.label || "Igreja",
        items: topLevelMenus.map((m) => ({
          href: m.href,
          title: m.label,
          text: describeMenu(m.href, m.label),
          openInNewTab: m.openInNewTab,
        })),
      };
    }
  }

  // 3. Fallback: usa os itens configurados do hub, sincronizando o título caso o menu tenha sido renomeado
  return {
    hubLabel: currentMenu?.label || (hubPath === "/igreja" ? "Igreja" : "Ortodoxia"),
    items: fallbackItems.map((item) => {
      const clean = normalizePagePath(item.href);
      const matchedMenu = data.menus.find((m) => normalizePagePath(m.href) === clean);
      return {
        ...item,
        title: matchedMenu?.label || item.title,
      };
    }),
  };
}

export function IgrejaHub() {
  const { hubs, featuredBlocksFor } = useSite();
  const h = hubs.igreja;
  const { hubLabel, items } = useDynamicHubItems("/igreja", h.items);
  const topBlocks = featuredBlocksFor("/igreja", "top");
  const bottomBlocks = featuredBlocksFor("/igreja", "bottom");

  return (
    <>
      <PageHero
        kicker={h.kicker}
        title={hubLabel || h.title}
        intro={h.intro}
        crumbs={[{ href: "/igreja", label: hubLabel }]}
      />
      {topBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `igreja-top-${idx}`} {...block} />
      ))}
      <section className="site-section mx-auto w-full max-w-site px-4">
        <HubGrid items={items} />
      </section>
      {bottomBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `igreja-bottom-${idx}`} {...block} />
      ))}
    </>
  );
}

export function OrtodoxiaHub() {
  const { hubs, featuredBlocksFor } = useSite();
  const h = hubs.ortodoxia;
  const { hubLabel, items } = useDynamicHubItems("/ortodoxia", h.items);
  const topBlocks = featuredBlocksFor("/ortodoxia", "top");
  const bottomBlocks = featuredBlocksFor("/ortodoxia", "bottom");

  return (
    <>
      <PageHero
        kicker={h.kicker}
        title={hubLabel || h.title}
        intro={h.intro}
        crumbs={[{ href: "/ortodoxia", label: hubLabel }]}
      />
      {topBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `ortodoxia-top-${idx}`} {...block} />
      ))}
      <section className="site-section mx-auto w-full max-w-site px-4">
        <HubGrid items={items} />
      </section>
      {bottomBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `ortodoxia-bottom-${idx}`} {...block} />
      ))}
    </>
  );
}
