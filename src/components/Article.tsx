import { Link } from "react-router-dom";
import type { DynamicPage } from "../types/cms";
import type { Crumb } from "../data/seo";
import { ShareBar } from "./ShareBar";

export function PageHero({
  title,
}: {
  kicker: string;
  title: string;
  intro: string;
  crumbs?: Crumb[];
}) {
  return <h1 className="sr-only">{title}</h1>;
}

export function ArticleBody({
  page,
  showShare = true,
}: {
  page: Pick<DynamicPage, "path" | "title" | "kicker" | "intro" | "sections"> & { coverImage?: string };
  showShare?: boolean;
}) {
  return (
    <article className="site-section mx-auto w-full max-w-site px-4">
      {page.coverImage ? (
        <div className="mb-8 overflow-hidden rounded-3xl shadow-card ring-1 ring-burgundy/10">
          <img src={page.coverImage} alt={page.title} className="max-h-[420px] w-full object-cover" />
        </div>
      ) : null}
      <div className="prose-church space-y-10">
        {page.sections.map((section, sIdx) => (
          <section key={`${section.title}-${sIdx}`}>
            <h2>{section.title}</h2>
            {section.image ? (
              <img
                src={section.image}
                alt={section.title}
                className="my-4 max-h-96 w-full rounded-2xl object-cover shadow-card"
                loading="lazy"
              />
            ) : null}
            {section.body.map((paragraph, pIdx) => (
              <p key={pIdx} className="text-lg leading-8 text-[#3a342d]">
                <LinkedText text={paragraph} />
              </p>
            ))}
          </section>
        ))}
      </div>
      {showShare ? <ShareBar title={page.title} path={page.path} /> : null}
    </article>
  );
}

export function HubGrid({
  items,
}: {
  items: { href: string; title: string; text: string; openInNewTab?: boolean }[];
}) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map((item) => {
        const isExternal = item.openInNewTab || /^https?:\/\//i.test(item.href);
        if (isExternal) {
          return (
            <a
              key={`${item.href}-${item.title}`}
              href={item.href}
              target="_blank"
              rel="noreferrer"
              className="rounded-3xl border border-burgundy/10 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-card"
            >
              <h2 className="font-serif text-2xl">{item.title}</h2>
              <p className="mt-2 text-stone">{item.text}</p>
            </a>
          );
        }
        return (
          <Link
            key={`${item.href}-${item.title}`}
            to={item.href}
            className="rounded-3xl border border-burgundy/10 bg-white p-6 transition hover:-translate-y-0.5 hover:shadow-card"
          >
            <h2 className="font-serif text-2xl">{item.title}</h2>
            <p className="mt-2 text-stone">{item.text}</p>
          </Link>
        );
      })}
    </div>
  );
}

const LINK_PATTERN = /\b([a-z0-9-]+\.(?:org|com|net|br)(?:\.br)?)\b/gi;

function LinkedText({ text }: { text: string }) {
  const parts = text.split(LINK_PATTERN);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={`https://${part}`}
            target="_blank"
            rel="noreferrer"
            className="font-medium text-burgundy underline decoration-gold underline-offset-4 hover:text-burgundy-light"
          >
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
