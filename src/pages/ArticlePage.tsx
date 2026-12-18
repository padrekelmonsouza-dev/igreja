import { useLocation } from "react-router-dom";
import { ArticleBody, PageHero } from "../components/Article";
import { FeaturedPerson } from "../components/FounderSection";
import { QuemSomosIntro } from "../components/QuemSomosIntro";
import { Related } from "../components/Related";
import { useSite } from "../contexts/SiteContext";
import type { Crumb } from "../data/seo";
import { NotFound } from "./NotFound";

const IGREJA_PAGES = new Set(["/mosteiro", "/pastorais", "/ordem-de-sao-jose", "/paroquias"]);

function crumbsFor(path: string, title: string): Crumb[] {
  const crumbs: Crumb[] = [];
  if (path.startsWith("/igreja/") || IGREJA_PAGES.has(path)) crumbs.push({ href: "/igreja", label: "Igreja" });
  if (path.startsWith("/ortodoxia/")) crumbs.push({ href: "/ortodoxia", label: "Ortodoxia" });
  if (path.startsWith("/formacao/")) crumbs.push({ href: "/formacao", label: "Formação" });
  crumbs.push({ href: path, label: title });
  return crumbs;
}

export function ArticlePage() {
  const { pathname } = useLocation();
  const { getPage, featuredBlocksFor } = useSite();
  const page = getPage(pathname);

  if (!page) {
    return <NotFound />;
  }

  const topBlocks = featuredBlocksFor(page.path, "top");
  const bottomBlocks = featuredBlocksFor(page.path, "bottom");

  return (
    <>
      <PageHero kicker={page.kicker} title={page.title} intro={page.intro} crumbs={crumbsFor(page.path, page.title)} />
      {topBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `top-${idx}`} {...block} />
      ))}
      {page.path === "/quem-somos" ? <QuemSomosIntro /> : null}
      <ArticleBody page={page} />
      {bottomBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `bottom-${idx}`} {...block} />
      ))}
      <Related paths={page.related} />
    </>
  );
}
