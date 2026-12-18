import { Link } from "react-router-dom";
import { ArticleBody, PageHero } from "../components/Article";
import { FeaturedPerson } from "../components/FounderSection";
import { OfficialNotice } from "../components/ShareBar";
import { normalizePagePath, useSite } from "../contexts/SiteContext";
import type { ClergyMember } from "../types/cms";

function displayName(person: ClergyMember) {
  return person.name.replace(" de Noronha e Valdigem", "");
}

function PortraitCard({ person }: { person: ClergyMember }) {
  return (
    <Link
      to={`/igreja/hierarquia/${person.slug}`}
      className="group relative isolate flex h-full min-h-[420px] flex-col overflow-hidden rounded-[1.75rem] bg-burgundy shadow-card"
    >
      <img
        src={person.image}
        alt={person.name}
        className="absolute inset-0 h-full w-full object-cover object-top transition duration-500 group-hover:scale-105"
        loading="lazy"
        decoding="async"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_28%,rgba(78,12,20,.94))]" />
      <div className="relative mt-auto p-5 text-white sm:p-6">
        {person.role ? (
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-soft">{person.role}</p>
        ) : null}
        <h3 className="mt-1 font-serif text-xl leading-tight sm:text-2xl">{displayName(person)}</h3>
        {person.summary ? <p className="mt-2 line-clamp-2 text-xs text-ivory/85">{person.summary}</p> : null}
        {person.facts.length > 0 ? (
          <dl className="mt-4 flex flex-wrap gap-2">
            {person.facts
              .filter((fact) => fact.label !== "Eparquia")
              .slice(0, 3)
              .map((fact) => (
                <div
                  key={fact.label}
                  className="rounded-full bg-white/12 px-3 py-1 text-xs text-ivory/90 ring-1 ring-white/15"
                >
                  <dt className="inline font-semibold">{fact.label}: </dt>
                  <dd className="inline">{fact.value}</dd>
                </div>
              ))}
          </dl>
        ) : null}
      </div>
    </Link>
  );
}

export function Hierarquia() {
  const { data, general, getPage, featuredBlocksFor } = useSite();
  const dynamicPage = getPage("/clero");
  const menuMatch = data.menus.find((m) => normalizePagePath(m.href) === "/clero");
  const hubMenu = data.menus.find((m) => normalizePagePath(m.href) === "/igreja");

  const pageTitle = dynamicPage?.title || menuMatch?.label || "Conselho";
  const pageKicker = dynamicPage?.kicker || hubMenu?.label || general.name;
  const pageIntro =
    dynamicPage?.intro || `Membros que integram ${pageTitle} da ${general.name}.`;

  const councilMembers = data.clergy.filter((c) => c.category !== "arcebispo");
  const topBlocks = featuredBlocksFor("/clero", "top");
  const bottomBlocks = featuredBlocksFor("/clero", "bottom");

  return (
    <>
      <PageHero
        kicker={pageKicker}
        title={pageTitle}
        intro={pageIntro}
        crumbs={[{ href: "/clero", label: pageTitle }]}
      />

      {topBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `clero-top-${idx}`} {...block} />
      ))}

      <section className="site-section mx-auto w-full max-w-[1280px] px-4">
        <div className="max-w-3xl">
          <p className="kicker">{pageKicker}</p>
          <h2 className="mt-2 font-serif text-4xl text-ink">{pageTitle}</h2>
          {pageIntro ? <p className="mt-3 text-stone">{pageIntro}</p> : null}
        </div>

        {councilMembers.length > 0 ? (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {councilMembers.map((person) => (
              <PortraitCard key={person.slug} person={person} />
            ))}
          </div>
        ) : !dynamicPage && topBlocks.length === 0 ? (
          <div className="mt-8">
            <OfficialNotice>
              Ainda não há membros publicados nesta seção. Cadastre novos integrantes pelo painel administrativo em{" "}
              <strong>Diretoria, Conselho &amp; Comunidades</strong>.
            </OfficialNotice>
          </div>
        ) : null}
      </section>

      {dynamicPage && dynamicPage.sections.length > 0 ? <ArticleBody page={dynamicPage} /> : null}

      {bottomBlocks.map((block, idx) => (
        <FeaturedPerson key={block.id || `clero-bottom-${idx}`} {...block} />
      ))}
    </>
  );
}
