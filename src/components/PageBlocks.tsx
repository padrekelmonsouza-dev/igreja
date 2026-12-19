import { ArticleBody } from "./Article";
import { FeaturedPerson } from "./FounderSection";
import { normalizePagePath, useSite } from "../contexts/SiteContext";

export function useDynamicRouteMeta(
  path: string,
  defaults: { kicker: string; title: string; intro: string },
) {
  const { data, getPage, featuredBlocksFor } = useSite();
  const clean = normalizePagePath(path);
  const dynamicPage = getPage(clean);
  const menuMatch = data.menus.find((m) => normalizePagePath(m.href) === clean);

  return {
    dynamicPage,
    menuLabel: menuMatch?.label || defaults.title,
    kicker: dynamicPage?.kicker || defaults.kicker,
    title: dynamicPage?.title || menuMatch?.label || defaults.title,
    intro: dynamicPage?.intro || defaults.intro,
    topBlocks: featuredBlocksFor(clean, "top"),
    bottomBlocks: featuredBlocksFor(clean, "bottom"),
  };
}

export function PageTopSlot({ path }: { path: string }) {
  const { featuredBlocksFor } = useSite();
  const blocks = featuredBlocksFor(path, "top");
  if (!blocks.length) return null;
  return (
    <>
      {blocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `${path}-top-${idx}`} {...block} />
      ))}
    </>
  );
}

export function PageExtraContent({ path }: { path: string }) {
  const { getPage } = useSite();
  const page = getPage(path);
  if (!page || !page.sections.length) return null;
  return <ArticleBody page={page} />;
}

export function PageBottomSlot({ path }: { path: string }) {
  const { featuredBlocksFor } = useSite();
  const blocks = featuredBlocksFor(path, "bottom");
  if (!blocks.length) return null;
  return (
    <>
      {blocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `${path}-bottom-${idx}`} {...block} />
      ))}
    </>
  );
}
