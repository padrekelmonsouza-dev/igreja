import { Link } from "react-router-dom";
import { ArticleBody, PageHero } from "../components/Article";
import { PageBottomSlot, PageTopSlot } from "../components/PageBlocks";
import { Related } from "../components/Related";
import { useSite } from "../contexts/SiteContext";

const INTRO_QUESTIONS = [
  "O que é a Igreja Ortodoxa?",
  "A Igreja Ortodoxa é cristã?",
  "Qual é a origem da Igreja Ortodoxa?",
  "O que significa ser ortodoxo?",
  "O que é a Divina Liturgia?",
  "O que são ícones ortodoxos?",
  "Como me batizar na Igreja Ortodoxa?",
  "Como funciona o casamento ortodoxo?",
  "Quem pode visitar uma igreja ortodoxa?",
  "Posso participar da liturgia sem ser ortodoxo?",
];

export function OrtodoxiaIntro() {
  const { data, getPage } = useSite();
  const page = getPage("/ortodoxia/o-que-e-a-ortodoxia");
  if (!page) return null;

  const faq = INTRO_QUESTIONS.map((question) => data.faq.find((item) => item.question === question)).filter(Boolean);

  return (
    <>
      <PageHero
        kicker={page.kicker}
        title={page.title}
        intro={page.intro}
        crumbs={[
          { href: "/ortodoxia", label: "Ortodoxia" },
          { href: page.path, label: page.title },
        ]}
      />
      <PageTopSlot path={page.path} />
      <ArticleBody page={page} />
      <section className="site-section mx-auto w-full max-w-site px-4">
        <h2 className="font-serif text-3xl">Perguntas frequentes</h2>
        <div className="mt-6 space-y-4">
          {faq.map((item) =>
            item ? (
              <article key={item.id} className="rounded-2xl border border-burgundy/10 bg-white p-5">
                <h3 className="font-serif text-xl">{item.question}</h3>
                <p className="mt-2 leading-7 text-[#3a342d]">{item.answer}</p>
                {item.href ? (
                  <Link className="mt-3 inline-block text-burgundy underline underline-offset-4" to={item.href}>
                    Ler mais
                  </Link>
                ) : null}
              </article>
            ) : null,
          )}
        </div>
      </section>
      <PageBottomSlot path={page.path} />
      <Related paths={page.related} />
    </>
  );
}
