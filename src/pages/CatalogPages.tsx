import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PageHero } from "../components/Article";
import { PageBottomSlot, PageExtraContent, PageTopSlot, useDynamicRouteMeta } from "../components/PageBlocks";
import { CategoryPills, OfficialNotice } from "../components/ShareBar";
import { useSite } from "../contexts/SiteContext";
import {
  FORMATION_CATEGORIES,
  LIBRARY_CATEGORIES,
  NEWS_CATEGORIES,
  VIDEO_CATEGORIES,
} from "../data/collections";
import type { CatalogEntry } from "../types/cms";

function CatalogLayout({
  kicker,
  title,
  intro,
  path,
  categories,
  items,
  empty,
}: {
  kicker: string;
  title: string;
  intro: string;
  path: string;
  categories: { slug: string; label: string }[];
  items: CatalogEntry[];
  empty: string;
}) {
  const [active, setActive] = useState("todos");
  const meta = useDynamicRouteMeta(path, { kicker, title, intro });
  const filtered = useMemo(
    () => (active === "todos" ? items : items.filter((item) => item.category === active)),
    [active, items],
  );

  return (
    <>
      <PageHero kicker={meta.kicker} title={meta.title} intro={meta.intro} crumbs={[{ href: path, label: meta.title }]} />
      <PageTopSlot path={path} />
      <PageExtraContent path={path} />
      <section className="site-section mx-auto w-full max-w-site px-4">
        <CategoryPills items={categories} active={active} onSelect={setActive} />
        {filtered.length === 0 ? (
          <div className="mt-8">
            <OfficialNotice>{empty}</OfficialNotice>
          </div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {filtered.map((item) => (
              <article key={item.id} className="rounded-3xl border border-burgundy/10 bg-white p-6">
                {item.image ? (
                  <img src={item.image} alt="" className="mb-4 h-44 w-full rounded-2xl object-cover" loading="lazy" />
                ) : null}
                <p className="text-sm uppercase tracking-[0.16em] text-burgundy">{item.category}</p>
                <h2 className="mt-2 font-serif text-2xl">{item.title}</h2>
                <p className="mt-2 text-stone">{item.summary}</p>
                {item.body?.length ? (
                  <div className="mt-3 space-y-2 text-sm leading-6 text-[#3a342d]">
                    {item.body.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>
                ) : null}
                {item.eventDate ? <p className="mt-2 text-sm font-semibold text-burgundy">{item.eventDate}</p> : null}
                {item.author ? <p className="text-sm text-stone">{item.author}</p> : null}
                {item.youtubeId ? (
                  <div className="mt-4 aspect-video overflow-hidden rounded-2xl">
                    <iframe
                      title={item.title}
                      src={`https://www.youtube-nocookie.com/embed/${item.youtubeId}`}
                      className="h-full w-full"
                      loading="lazy"
                      allowFullScreen
                    />
                  </div>
                ) : item.fileUrl ? (
                  <a
                    className="mt-4 inline-block text-burgundy underline underline-offset-4"
                    href={item.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Baixar material
                  </a>
                ) : item.href ? (
                  item.href.startsWith("http") ? (
                    <a
                      className="mt-4 inline-block text-burgundy underline underline-offset-4"
                      href={item.href}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Abrir
                    </a>
                  ) : (
                    <Link className="mt-4 inline-block text-burgundy underline underline-offset-4" to={item.href}>
                      Abrir
                    </Link>
                  )
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
      <PageBottomSlot path={path} />
    </>
  );
}

export function Formacao() {
  const { catalogByKind, getPage } = useSite();
  const [active, setActive] = useState("todos");
  const article = getPage("/formacao");
  const meta = useDynamicRouteMeta("/formacao", {
    kicker: "Formação",
    title: "Área de formação",
    intro: article?.intro || "Caminhos de estudo para conhecer a fé e a tradição ortodoxas.",
  });
  const allItems = catalogByKind("formation");
  const items = active === "todos" ? allItems : allItems.filter((item) => item.category === active);
  const emptyCategory = active !== "todos" && items.length === 0;

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/formacao", label: meta.title }]}
      />
      <PageTopSlot path="/formacao" />
      <PageExtraContent path="/formacao" />
      <section className="site-section mx-auto w-full max-w-site px-4">
        <CategoryPills items={FORMATION_CATEGORIES} active={active} onSelect={setActive} />
        {emptyCategory ? (
          <div className="mt-8">
            <OfficialNotice>
              Ainda não há artigos publicados nesta categoria. A estrutura está pronta para receber conteúdo oficial.
            </OfficialNotice>
          </div>
        ) : (
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <Link
                key={item.id}
                to={item.href || "/formacao"}
                className="rounded-3xl border border-burgundy/10 bg-white p-6 hover:shadow-card"
              >
                {item.image ? (
                  <img src={item.image} alt="" className="mb-4 h-36 w-full rounded-2xl object-cover" loading="lazy" />
                ) : null}
                <p className="text-sm uppercase tracking-[0.16em] text-burgundy">
                  {FORMATION_CATEGORIES.find((category) => category.slug === item.category)?.label || item.category}
                </p>
                <h2 className="mt-2 font-serif text-2xl">{item.title}</h2>
                <p className="mt-2 text-stone">{item.summary}</p>
              </Link>
            ))}
          </div>
        )}
      </section>
      <PageBottomSlot path="/formacao" />
    </>
  );
}

export function Noticias() {
  const { catalogByKind } = useSite();
  return (
    <CatalogLayout
      kicker="Vida da Igreja"
      title="Notícias"
      intro="Atualizações da Igreja, reflexões, homilias e conteúdo editorial."
      path="/noticias"
      categories={NEWS_CATEGORIES}
      items={catalogByKind("news")}
      empty="Ainda não há notícias publicadas. Adicione novas notícias diretamente pelo Painel Administrativo."
    />
  );
}

export function Biblioteca() {
  const { catalogByKind } = useSite();
  return (
    <CatalogLayout
      kicker="Livros e documentos"
      title="Biblioteca digital"
      intro="Materiais, textos e documentos autorizados para estudo da fé ortodoxa."
      path="/biblioteca"
      categories={LIBRARY_CATEGORIES}
      items={catalogByKind("library")}
      empty="A biblioteca aguarda materiais publicados pelo Painel Administrativo."
    />
  );
}

export function Videos() {
  const { catalogByKind } = useSite();
  return (
    <CatalogLayout
      kicker="Ouvir e ver"
      title="Central de vídeos"
      intro="Liturgia, homilias, catequese, história, entrevistas, música bizantina e eventos."
      path="/videos"
      categories={VIDEO_CATEGORIES}
      items={catalogByKind("video")}
      empty="Nenhum vídeo cadastrado nesta central ainda. Adicione vídeos pelo Painel Administrativo."
    />
  );
}

export function Eventos() {
  const { catalogByKind } = useSite();
  return (
    <CatalogLayout
      kicker="Agenda"
      title="Eventos"
      intro="Festas, visitas pastorais e encontros da Igreja."
      path="/eventos"
      categories={[{ slug: "eventos", label: "Eventos" }]}
      items={catalogByKind("event")}
      empty="Não há eventos publicados no momento. Cadastre novos eventos pelo Painel Administrativo."
    />
  );
}
