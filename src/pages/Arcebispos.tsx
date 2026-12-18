import { Link } from "react-router-dom";
import { ArticleBody, PageHero } from "../components/Article";
import { FeaturedPerson } from "../components/FounderSection";
import { normalizePagePath, useSite } from "../contexts/SiteContext";

export function Arcebispos() {
  const { archbishops, data, getPage, featuredBlocksFor } = useSite();
  const dynamicPage = getPage("/arcebispos");
  const menuMatch = data.menus.find((m) => normalizePagePath(m.href) === "/arcebispos");
  const hubMenu = data.menus.find((m) => normalizePagePath(m.href) === "/igreja");

  const pageTitle = dynamicPage?.title || menuMatch?.label || "Diretoria Executiva";
  const pageKicker = dynamicPage?.kicker || hubMenu?.label || "Associação Theotokos";
  const pageIntro =
    dynamicPage?.intro ||
    "Membros e lideranças que compõem a Diretoria Executiva da Associação Theotokos.";

  const topBlocks = featuredBlocksFor("/arcebispos", "top");
  const bottomBlocks = featuredBlocksFor("/arcebispos", "bottom");

  return (
    <>
      <PageHero
        kicker={pageKicker}
        title={pageTitle}
        intro={pageIntro}
        crumbs={[
          { href: "/igreja", label: hubMenu?.label || "Associação Theotokos" },
          { href: "/arcebispos", label: pageTitle },
        ]}
      />

      {topBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `dir-top-${idx}`} {...block} />
      ))}

      {archbishops.length > 0 ? (
        <section className="site-section mx-auto w-full max-w-site px-4">
          <div className="mb-8 max-w-3xl">
            <p className="kicker">{pageKicker}</p>
            <h2 className="mt-2 font-serif text-4xl text-ink">{pageTitle}</h2>
            {pageIntro ? <p className="mt-3 text-stone">{pageIntro}</p> : null}
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {archbishops.map((person) => (
              <Link
                key={person.slug}
                to={`/igreja/hierarquia/${person.slug}`}
                className="overflow-hidden rounded-3xl border border-burgundy/12 bg-white transition hover:-translate-y-0.5 hover:shadow-card"
              >
                <div className="relative h-72 bg-parchment">
                  <img src={person.image} alt={person.name} className="h-full w-full object-cover object-top" />
                </div>
                <div className="p-6">
                  <h3 className="font-serif text-2xl text-ink">{person.name}</h3>
                  {person.role ? <p className="mt-1 font-medium text-burgundy">{person.role}</p> : null}
                  {person.summary ? <p className="mt-3 text-stone">{person.summary}</p> : null}
                  {person.facts.length > 0 ? (
                    <dl className="mt-4 space-y-1 text-sm">
                      {person.facts.map((fact) => (
                        <div key={fact.label}>
                          <dt className="inline font-bold">{fact.label}: </dt>
                          <dd className="inline">{fact.value}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {dynamicPage && dynamicPage.sections.length > 0 ? <ArticleBody page={dynamicPage} /> : null}

      {bottomBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `dir-bottom-${idx}`} {...block} />
      ))}
    </>
  );
}
