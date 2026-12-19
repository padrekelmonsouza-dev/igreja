import { Link } from "react-router-dom";
import { PageHero } from "../components/Article";
import { PageBottomSlot, PageExtraContent, PageTopSlot, useDynamicRouteMeta } from "../components/PageBlocks";
import { NavLabel } from "../components/NavIcon";
import { useSite } from "../contexts/SiteContext";
import { iconForPath } from "../data/content";

const GROUPS = [
  {
    title: "Comece por aqui",
    paths: ["/ortodoxia/o-que-e-a-ortodoxia", "/ortodoxia/catolica-e-ortodoxa", "/primeira-visita", "/igreja/nossa-fe"],
  },
  {
    title: "Fé e liturgia",
    paths: ["/liturgia", "/ortodoxia/santos", "/ortodoxia/theotokos", "/sacramentos", "/ortodoxia/oracao", "/ortodoxia/jejum"],
  },
  {
    title: "Vida da Igreja",
    paths: ["/calendario", "/ortodoxia/batismo", "/catequese", "/igreja/nossa-historia", "/paroquias"],
  },
  {
    title: "Institucional",
    paths: ["/igreja", "/arcebispos", "/clero", "/mosteiro", "/missoes"],
  },
];

export function Enciclopedia() {
  const { data } = useSite();
  const meta = useDynamicRouteMeta("/enciclopedia", {
    kicker: "Enciclopédia",
    title: "Biblioteca viva de conteúdos",
    intro: "Artigos, formação, história, glossário e vida comunitária.",
  });
  const knownPaths = new Set(GROUPS.flatMap((g) => g.paths));
  const customPages = data.pages.filter((p) => !knownPaths.has(p.path));

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/enciclopedia", label: meta.title }]}
      />
      <PageTopSlot path="/enciclopedia" />
      <PageExtraContent path="/enciclopedia" />
      <section className="site-section mx-auto w-full max-w-site px-4">
        <div className="mb-10 grid gap-3 sm:grid-cols-3">
          <Link to="/perguntas-frequentes" className="rounded-2xl border border-burgundy/10 bg-white p-5 hover:shadow-card">
            <h2 className="text-xl">
              <NavLabel icon="question" label="Perguntas frequentes" variant="badge" />
            </h2>
            <p className="mt-2 text-stone">O que mais se pergunta sobre a Ortodoxia, respondido com clareza.</p>
          </Link>
          <Link to="/glossario" className="rounded-2xl border border-burgundy/10 bg-white p-5 hover:shadow-card">
            <h2 className="text-xl">
              <NavLabel icon="glossary" label="Glossário" variant="badge" />
            </h2>
            <p className="mt-2 text-stone">Ícone, Theotokos, sínodo, jejum e os termos da liturgia.</p>
          </Link>
          <Link to="/pesquisa" className="rounded-2xl border border-burgundy/10 bg-white p-5 hover:shadow-card">
            <h2 className="text-xl">
              <NavLabel icon="search" label="Busca do portal" variant="badge" />
            </h2>
            <p className="mt-2 text-stone">Encontre qualquer artigo, paróquia ou perfil do clero.</p>
          </Link>
        </div>
        {GROUPS.map((group) => (
          <section key={group.title} className="mb-12">
            <h2 className="font-serif text-3xl">{group.title}</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {group.paths.map((path) => {
                const page = data.pages.find((item) => item.path === path);
                const extras: Record<string, string> = {
                  "/igreja/hierarquia": "Bispos e sacerdotes da Igreja no Brasil.",
                  "/clero": "Bispos e sacerdotes da Igreja no Brasil.",
                  "/paroquias": "Encontre uma paróquia ortodoxa por estado, cidade ou sacerdote.",
                  "/sacramentos": "Os Santos Mistérios: Batismo, Crisma, Eucaristia, Confissão, Unção, Matrimônio e Ordem.",
                  "/arcebispos": "O primaz do Santo Sínodo e o Arcebispo Metropolita da América do Sul.",
                  "/igreja": "Arcebispos, mosteiros, paróquias, pastorais e a Ordem de São José.",
                };
                const titles: Record<string, string> = {
                  "/igreja/hierarquia": "Clero",
                  "/clero": "Clero",
                  "/paroquias": "Paróquias",
                  "/sacramentos": "Sacramentos",
                  "/arcebispos": "Arcebispos",
                  "/igreja": "Igreja",
                };
                const title = page?.title || titles[path] || path;
                const intro = page?.intro || extras[path] || "";
                return (
                  <Link key={path} to={path} className="rounded-2xl border border-burgundy/10 bg-white p-5 hover:shadow-card">
                    <h3 className="text-xl">
                      <NavLabel icon={iconForPath(path)} label={title} variant="badge" />
                    </h3>
                    <p className="mt-2 text-sm text-stone">{intro}</p>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}

        {customPages.length > 0 ? (
          <section className="mb-12">
            <h2 className="font-serif text-3xl">Mais artigos e páginas</h2>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {customPages.map((page) => (
                <Link key={page.path} to={page.path} className="rounded-2xl border border-burgundy/10 bg-white p-5 hover:shadow-card">
                  <h3 className="text-xl">
                    <NavLabel icon={iconForPath(page.path)} label={page.title} variant="badge" />
                  </h3>
                  <p className="mt-2 text-sm text-stone">{page.intro}</p>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </section>
      <PageBottomSlot path="/enciclopedia" />
    </>
  );
}
