import { Link } from "react-router-dom";
import { PageHero } from "../components/Article";
import { Related } from "../components/Related";
import { useSite } from "../contexts/SiteContext";

export function Faq() {
  const { data } = useSite();

  return (
    <>
      <PageHero
        kicker="Perguntas frequentes"
        title="O que as pessoas perguntam sobre a Igreja Ortodoxa"
        intro="Respostas diretas, em português, para quem pesquisa a fé ortodoxa no Brasil — da primeira visita ao jejum, dos ícones ao Batismo."
        crumbs={[{ href: "/perguntas-frequentes", label: "Perguntas frequentes" }]}
      />
      <section className="site-section mx-auto w-full max-w-site px-4">
        <div className="space-y-4">
          {data.faq.map((item) => (
            <article key={item.id} className="rounded-3xl border border-burgundy/12 bg-white p-6">
              <h2 className="text-2xl">{item.question}</h2>
              <p className="mt-3 text-lg leading-8 text-[#3a342d]">{item.answer}</p>
              {item.href ? (
                <Link className="mt-4 inline-block text-burgundy underline underline-offset-4" to={item.href}>
                  Ler o artigo completo
                </Link>
              ) : null}
            </article>
          ))}
        </div>
      </section>
      <Related paths={["/ortodoxia/o-que-e-a-ortodoxia", "/ortodoxia/catolica-e-ortodoxa", "/primeira-visita", "/glossario"]} />
    </>
  );
}
