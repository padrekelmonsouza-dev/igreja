import { useSite } from "../contexts/SiteContext";

export function QuemSomosIntro() {
  const { home } = useSite();
  const intro = home.quemSomosIntro;

  return (
    <section className="site-section bg-ivory px-4">
      <div className="mx-auto grid w-full max-w-site items-center gap-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-14">
        <div className="max-w-2xl">
          <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.22em] text-burgundy">
            <span className="h-px w-10 bg-gold" aria-hidden="true" />
            {intro.kicker}
          </p>
          <h2 className="mt-5 font-serif text-5xl leading-[1.02] text-ink sm:text-6xl">
            {intro.titleLine1}
            <span className="block text-burgundy">{intro.titleLine2}</span>
          </h2>
          <p className="mt-5 font-serif text-lg leading-7 text-stone">{intro.lead}</p>
          <div
            className="my-5 h-px w-full bg-[linear-gradient(90deg,#D4AF37,rgba(212,175,55,.2),transparent)]"
            aria-hidden="true"
          />
          {intro.paragraphs.map((p, i) => (
            <p key={i} className={`${i > 0 ? "mt-3 " : ""}text-[15px] leading-7 text-stone`}>
              {p}
            </p>
          ))}
          {intro.highlightPrefix || intro.highlightStrong ? (
            <p className="mt-5 flex items-start gap-3 font-serif text-[15px] italic leading-6 text-stone">
              <span className="mt-0.5 text-xl not-italic leading-none text-gold" aria-hidden="true">
                ✦
              </span>
              <span>
                {intro.highlightPrefix}{" "}
                <strong className="not-italic text-burgundy">{intro.highlightStrong}</strong>
              </span>
            </p>
          ) : null}
        </div>
        {intro.image ? (
          <img
            src={intro.image}
            alt={intro.imageAlt || intro.titleLine1}
            width={600}
            height={600}
            className="aspect-square h-auto w-full rounded-[1.75rem] object-cover shadow-card ring-1 ring-gold/40"
          />
        ) : null}
      </div>
    </section>
  );
}
