import { FormEvent, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PageHero } from "../components/Article";
import { PageBottomSlot, PageExtraContent, PageTopSlot, useDynamicRouteMeta } from "../components/PageBlocks";
import { useSite } from "../contexts/SiteContext";

export function Paroquias() {
  const { data } = useSite();
  const [query, setQuery] = useState("");
  const meta = useDynamicRouteMeta("/paroquias", {
    kicker: "Associação Theotokos",
    title: "Paróquias",
    intro: "Encontre uma comunidade por estado, cidade ou responsável.",
  });

  const parishes = useMemo(
    () =>
      data.communities.map((c) => ({
        slug: c.slug,
        estado: c.state,
        cidade: c.city,
        comunidade: c.name,
        sacerdote: c.clergy || "Responsável local",
        endereco: c.address || "Endereço a confirmar com a comunidade",
        contato: c.phone || "Ver comunidade",
        href: `/comunidades/${c.slug}`,
      })),
    [data.communities],
  );

  const results = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return parishes;
    return parishes.filter((parish) =>
      `${parish.estado} ${parish.cidade} ${parish.comunidade} ${parish.sacerdote}`.toLowerCase().includes(term),
    );
  }, [query, parishes]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
  }

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/paroquias", label: meta.title }]}
      />

      <PageTopSlot path="/paroquias" />
      <PageExtraContent path="/paroquias" />

      {parishes.length > 0 ? (
        <section className="site-section mx-auto w-full max-w-site px-4">
          <div className="mb-8 max-w-3xl">
            <p className="kicker">{meta.kicker}</p>
            <h2 className="mt-2 font-serif text-4xl text-ink">{meta.title}</h2>
            {meta.intro ? <p className="mt-3 text-stone">{meta.intro}</p> : null}
          </div>

          <form onSubmit={onSubmit} className="mb-8">
            <label
              className="mb-2 block text-sm font-bold uppercase tracking-[0.16em] text-burgundy"
              htmlFor="parish-search"
            >
              Buscar comunidade
            </label>
            <input
              id="parish-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Estado, cidade, comunidade ou responsável"
              className="h-14 w-full rounded-2xl border border-[rgba(90,13,24,.18)] bg-white px-5 outline-none ring-burgundy/20 focus:ring-2"
            />
          </form>

          <div className="overflow-hidden rounded-3xl border border-[rgba(90,13,24,.12)] bg-white">
            <div className="hidden grid-cols-4 bg-parchment px-5 py-3 text-sm font-bold uppercase tracking-wide text-burgundy md:grid">
              <span>Estado</span>
              <span>Cidade</span>
              <span>Comunidade</span>
              <span>Responsável</span>
            </div>
            {results.length === 0 ? (
              <p className="px-5 py-8 text-muted">Nenhuma comunidade encontrada para esta busca.</p>
            ) : (
              results.map((parish) => (
                <Link
                  key={parish.slug}
                  to={parish.href}
                  className="grid gap-1 border-t border-[rgba(90,13,24,.08)] px-5 py-4 hover:bg-parchment/50 md:grid-cols-4"
                >
                  <span>{parish.estado}</span>
                  <span>{parish.cidade}</span>
                  <span>{parish.comunidade}</span>
                  <span>{parish.sacerdote}</span>
                </Link>
              ))
            )}
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {results.map((parish) => (
              <article key={`${parish.slug}-card`} className="rounded-3xl border border-[rgba(90,13,24,.12)] bg-white p-6">
                <p className="text-sm font-bold text-burgundy">
                  {parish.cidade} · {parish.estado}
                </p>
                <h3 className="mt-2 font-serif text-2xl">{parish.comunidade}</h3>
                <p className="mt-3 text-muted">{parish.endereco}</p>
                <p className="mt-2">{parish.sacerdote}</p>
                <p className="mt-1 text-sm">{parish.contato}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <PageBottomSlot path="/paroquias" />
    </>
  );
}
