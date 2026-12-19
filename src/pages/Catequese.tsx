import { useEffect, useId, useRef, useState } from "react";
import { PageHero } from "../components/Article";
import { KnowOrthodoxy } from "../components/KnowOrthodoxy";
import { NavIcon, type NavIconName } from "../components/NavIcon";
import { PageBottomSlot, PageExtraContent, PageTopSlot, useDynamicRouteMeta } from "../components/PageBlocks";
import { useSite } from "../contexts/SiteContext";
import type { LiturgicalCardItem, LiturgicalTopicItem } from "../types/cms";

type ModalItem =
  | { kind: "path"; data: LiturgicalCardItem }
  | { kind: "topic"; data: LiturgicalTopicItem };

function CatequeseModal({ item, sectionLabel, onClose }: { item: ModalItem; sectionLabel: string; onClose: () => void }) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const isPath = item.kind === "path";
  const title = item.data.title;
  const kicker = isPath ? item.data.kicker : sectionLabel;
  const paragraphs = item.data.body;

  useEffect(() => {
    const timer = window.setTimeout(() => closeRef.current?.focus(), 40);
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    const previous = document.body.style.overflowY;
    document.body.style.overflowY = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflowY = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6">
      <button type="button" className="absolute inset-0 bg-ink/55" aria-label="Fechar informações" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl bg-white shadow-card sm:rounded-3xl"
      >
        {isPath ? (
          <div className="relative h-40 shrink-0 overflow-hidden sm:h-48">
            <img
              src={item.data.image}
              alt=""
              className="absolute inset-0 h-full w-full object-cover object-[center_18%]"
            />
            <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_20%,rgba(78,12,20,.92))]" />
          </div>
        ) : null}
        <div className="flex items-start justify-between gap-4 border-b border-burgundy/10 px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            {isPath ? null : (
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-burgundy text-gold-soft ring-1 ring-gold/30">
                <NavIcon name={item.data.icon as NavIconName} className="h-6 w-6" />
              </span>
            )}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-burgundy">{kicker}</p>
              <h2 id={titleId} className="mt-1 font-serif text-2xl leading-tight text-ink sm:text-3xl">
                {title}
              </h2>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-burgundy/20 text-burgundy"
            aria-label="Fechar"
            onClick={onClose}
          >
            ×
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">
          {paragraphs.map((paragraph, idx) => (
            <p key={idx} className="mt-3 text-base leading-7 text-ink first:mt-0">
              {paragraph}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

function PathCard({ path, onOpen }: { path: LiturgicalCardItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative isolate flex h-full min-h-[420px] flex-col overflow-hidden rounded-[1.75rem] bg-burgundy text-left shadow-card"
    >
      <img
        src={path.image}
        alt=""
        className={`absolute inset-0 h-full w-full object-cover transition duration-500 ${path.imageClass || "object-top group-hover:scale-105"}`}
        loading="lazy"
        decoding="async"
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_28%,rgba(78,12,20,.94))]" />
      <div className="relative mt-auto p-5 text-white sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-soft">{path.kicker}</p>
        <h3 className="mt-1 font-serif text-[1.35rem] leading-tight sm:text-2xl">{path.title}</h3>
        <p className="mt-3 text-sm leading-6 text-ivory/90">{path.summary}</p>
      </div>
    </button>
  );
}

function TopicCard({ topic, onOpen }: { topic: LiturgicalTopicItem; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-full flex-col rounded-[1.75rem] bg-white p-6 text-left shadow-card ring-1 ring-burgundy/10 transition hover:-translate-y-0.5"
    >
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-[linear-gradient(160deg,#6E121C,#9B2430)] text-gold-soft shadow-[inset_0_1px_0_rgba(255,255,255,.22)]">
        <NavIcon name={topic.icon as NavIconName} className="h-7 w-7" />
      </span>
      <h3 className="mt-5 font-serif text-2xl leading-tight text-ink">{topic.title}</h3>
      <p className="mt-2 text-sm leading-6 text-stone">{topic.summary}</p>
    </button>
  );
}

export function Catequese() {
  const { liturgical } = useSite();
  const [open, setOpen] = useState<ModalItem | null>(null);
  const meta = useDynamicRouteMeta("/catequese", liturgical.catechesisHero);

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/catequese", label: meta.title }]}
      />

      <PageTopSlot path="/catequese" />
      <PageExtraContent path="/catequese" />

      {liturgical.catechesisPaths.length > 0 ? (
        <section id="caminhos" className="site-section mx-auto w-full max-w-[1280px] px-4">
          <div>
            <p className="kicker">{liturgical.catechesisHero.kicker}</p>
            <h2 className="mt-3 font-serif text-4xl">{liturgical.catechesisHero.title}</h2>
            <p className="mt-3 max-w-3xl text-stone">{liturgical.catechesisHero.intro}</p>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {liturgical.catechesisPaths.map((path) => (
              <PathCard key={path.slug} path={path} onOpen={() => setOpen({ kind: "path", data: path })} />
            ))}
          </div>
        </section>
      ) : null}

      {liturgical.catechesisTopics.length > 0 ? (
        <section id="temas" className="site-section mx-auto w-full max-w-[1280px] px-4">
          <div>
            <p className="kicker">{meta.title}</p>
            <h2 className="mt-3 font-serif text-4xl">Temas em destaque</h2>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {liturgical.catechesisTopics.map((topic) => (
              <TopicCard key={topic.slug} topic={topic} onOpen={() => setOpen({ kind: "topic", data: topic })} />
            ))}
          </div>
        </section>
      ) : null}

      <PageBottomSlot path="/catequese" />
      {liturgical.catechesisPaths.length > 0 || liturgical.catechesisTopics.length > 0 ? <KnowOrthodoxy /> : null}
      {open ? <CatequeseModal item={open} sectionLabel={meta.title} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
