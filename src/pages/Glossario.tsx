import { Link } from "react-router-dom";
import { PageHero } from "../components/Article";
import { PageBottomSlot, PageExtraContent, PageTopSlot, useDynamicRouteMeta } from "../components/PageBlocks";
import { Related } from "../components/Related";
import { useSite } from "../contexts/SiteContext";

export function Glossario() {
  const { data } = useSite();
  const meta = useDynamicRouteMeta("/glossario", {
    kicker: "Vocabulário da fé",
    title: "Glossário",
    intro: "Termos da liturgia, da teologia e da vida comunitária explicados em português.",
  });

  const grouped = data.glossary.reduce<Record<string, typeof data.glossary>>((acc, item) => {
    const letter = (item.term.normalize("NFD").replace(/\p{Diacritic}/gu, "")[0] || "#").toUpperCase();
    acc[letter] = acc[letter] ? [...acc[letter], item] : [item];
    return acc;
  }, {});

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/glossario", label: meta.title }]}
      />
      <PageTopSlot path="/glossario" />
      <PageExtraContent path="/glossario" />
      <section className="site-section mx-auto w-full max-w-site px-4">
        {Object.entries(grouped).map(([letter, terms]) => (
          <section key={letter} className="mb-10">
            <h2 className="mb-4 font-serif text-3xl text-burgundy">{letter}</h2>
            <div className="space-y-4">
              {terms.map((item) => (
                <article key={item.id} className="rounded-2xl border border-burgundy/12 bg-white p-5">
                  <h3 className="text-xl">{item.term}</h3>
                  <p className="mt-2 leading-7 text-[#3a342d]">{item.definition}</p>
                  {item.href ? (
                    <Link className="mt-2 inline-block text-sm text-burgundy underline underline-offset-4" to={item.href}>
                      Ver página
                    </Link>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ))}
      </section>
      <PageBottomSlot path="/glossario" />
      <Related paths={["/enciclopedia", "/liturgia", "/ortodoxia/o-que-e-a-ortodoxia"]} />
    </>
  );
}
