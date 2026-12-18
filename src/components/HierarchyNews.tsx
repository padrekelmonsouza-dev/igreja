import { Link } from "react-router-dom";
import { useSite } from "../contexts/SiteContext";

export function HierarchyNews() {
  const { data } = useSite();
  const { hierarchyKicker, hierarchyTitle, hierarchyCards } = data.home;

  return (
    <section className="site-section">
      <div className="mx-auto w-full max-w-site px-4">
        <h2 className="font-serif leading-tight">
          <span className="block text-lg text-[#6E121C] sm:text-xl">{hierarchyKicker}</span>
          <span className="mt-1 block text-3xl text-[#1A0E0C] sm:text-4xl">{hierarchyTitle}</span>
        </h2>
        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {hierarchyCards.map((card) => (
            <article
              key={card.slug}
              className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#d9e2ec] bg-white shadow-[0_8px_24px_-18px_rgba(15,23,42,.45)]"
            >
              <div className="aspect-[16/10] overflow-hidden bg-[#f6f1e8]">
                <img
                  src={card.image}
                  alt={card.title}
                  className={`h-full w-full ${card.imageClass || "object-cover object-center"}`}
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <div className="flex flex-1 flex-col p-5">
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#6E121C]">{card.kicker}</p>
                <h3 className="mt-1 font-serif text-2xl leading-tight text-[#1A0E0C]">{card.title}</h3>
                <p className="mt-1 text-xs text-[#5C5348]">{card.meta}</p>
                <p className="mt-3 flex-1 text-sm leading-6 text-[#3a342d]">{card.body}</p>
                <Link
                  to={`/igreja/hierarquia/${card.slug}`}
                  className="mt-4 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em] text-[#6E121C] hover:underline"
                >
                  Ler perfil completo
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
