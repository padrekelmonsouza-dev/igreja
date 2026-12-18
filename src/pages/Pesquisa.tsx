import { FormEvent, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { PageHero } from "../components/Article";
import { useSite } from "../contexts/SiteContext";

function norm(v: string) {
  return v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function Pesquisa() {
  const { data } = useSite();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const q = params.get("q") || "";

  const results = useMemo(() => {
    const terms = norm(q).split(/\s+/).filter((t) => t.length > 1);
    if (!terms.length) return [];

    const index: { href: string; title: string; haystack: string }[] = [
      ...data.pages.map((p) => ({
        href: p.path,
        title: p.title,
        haystack: norm([p.title, p.kicker, p.intro, ...p.sections.flatMap((s) => [s.title, ...s.body])].join(" ")),
      })),
      ...data.clergy.map((c) => ({
        href: `/igreja/hierarquia/${c.slug}`,
        title: c.name,
        haystack: norm([c.name, c.role, c.summary, ...c.facts.map((f) => f.value)].join(" ")),
      })),
      ...data.communities.map((c) => ({
        href: `/comunidades/${c.slug}`,
        title: c.name,
        haystack: norm(`${c.name} ${c.city} ${c.state} ${c.clergy} ${c.address} ${c.summary}`),
      })),
      ...data.products.map((p) => ({
        href: "/loja",
        title: `Loja: ${p.name}`,
        haystack: norm(`${p.name} ${p.subtitle} ${p.summary}`),
      })),
      ...data.faq.map((f) => ({
        href: f.href || "/perguntas-frequentes",
        title: f.question,
        haystack: norm(`${f.question} ${f.answer}`),
      })),
      ...data.glossary.map((g) => ({
        href: g.href || "/glossario",
        title: `Glossário: ${g.term}`,
        haystack: norm(`${g.term} ${g.definition}`),
      })),
      ...data.menus.map((m) => ({
        href: m.href,
        title: m.label,
        haystack: norm(m.label),
      })),
    ];

    const seen = new Set<string>();
    return index
      .map((item) => ({
        ...item,
        score: terms.reduce((s, t) => s + (item.haystack.includes(t) ? (norm(item.title).includes(t) ? 3 : 1) : 0), 0),
      }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .filter((item) => {
        const key = `${item.href}::${item.title}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 30);
  }, [q, data]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("q") || "").trim();
    navigate(value ? `/pesquisa?q=${encodeURIComponent(value)}` : "/pesquisa");
  }

  return (
    <>
      <PageHero
        kicker="Pesquisa"
        title="Buscar no portal"
        intro="Encontre páginas de fé, liturgia, clero, comunidades e formação."
        crumbs={[{ href: "/pesquisa", label: "Pesquisa" }]}
      />
      <section className="site-section mx-auto w-full max-w-site px-4">
        <form onSubmit={onSubmit} className="search-form">
          <input
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Ex.: O que é a Divina Liturgia?"
            className="search-field flex-1 border border-burgundy/18 outline-none"
          />
          <button className="btn btn-burgundy px-10" type="submit">
            Pesquisar
          </button>
        </form>
        <div className="mt-8 space-y-3">
          {!q ? (
            <div>
              <p className="text-muted">Digite um termo para começar, ou escolha uma busca frequente:</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  "Igreja Ortodoxa",
                  "Católica e Ortodoxa",
                  "Divina Liturgia",
                  "ícones",
                  "jejum",
                  "primeira visita",
                  "paróquias",
                ].map((term) => (
                  <Link
                    key={term}
                    to={`/pesquisa?q=${encodeURIComponent(term)}`}
                    className="rounded-full border border-burgundy/15 bg-white px-4 py-2 text-sm hover:border-burgundy/40"
                  >
                    {term}
                  </Link>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <p className="text-muted">Nenhum resultado para “{q}”.</p>
          ) : (
            results.map((item) => (
              <Link
                key={`${item.href}-${item.title}`}
                to={item.href}
                className="block rounded-2xl border border-burgundy/12 bg-white px-5 py-4 hover:shadow-card"
              >
                <h2 className="text-xl">{item.title}</h2>
                <p className="mt-1 text-sm text-burgundy">{item.href}</p>
              </Link>
            ))
          )}
        </div>
      </section>
    </>
  );
}
