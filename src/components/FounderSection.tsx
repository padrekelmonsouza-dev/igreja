import { Link } from "react-router-dom";
import { useSite } from "../contexts/SiteContext";

type FeaturedPersonProps = {
  kicker: string;
  name: string;
  accent: string;
  image: string;
  imageAlt: string;
  cutout?: boolean;
  imagePosition?: string;
  lead: string;
  paragraphs: string[];
  quoteLead: string;
  quote: string;
  profileHref: string;
  profileLabel: string;
};

export function FeaturedPerson({
  kicker,
  name,
  accent,
  image,
  imageAlt,
  cutout,
  imagePosition,
  lead,
  paragraphs,
  quoteLead,
  quote,
  profileHref,
  profileLabel,
}: FeaturedPersonProps) {
  const hasImage = Boolean(image && image.trim());
  const hasQuote = Boolean((quoteLead && quoteLead.trim()) || (quote && quote.trim()));
  const hasCta = Boolean(profileLabel && profileLabel.trim() && profileHref && profileHref.trim());
  const isExternal = hasCta && /^https?:\/\//i.test(profileHref);

  return (
    <section className="site-section bg-ivory px-4">
      <div
        className={`mx-auto grid w-full max-w-[1280px] items-center gap-8 ${
          hasImage ? "lg:grid-cols-[350px_minmax(0,1fr)] lg:gap-14" : "max-w-3xl"
        }`}
      >
        {hasImage ? (
          <div className="relative order-2 h-[493px] overflow-hidden rounded-[1.75rem] bg-[radial-gradient(circle_at_50%_30%,#9B2430_0%,#6E121C_55%,#3d0a10_100%)] shadow-card ring-1 ring-gold/40 md:order-none lg:h-[560px]">
            {cutout ? (
              <>
                <div
                  aria-hidden="true"
                  className="absolute left-1/2 top-[14%] h-56 w-56 -translate-x-1/2 rounded-full bg-gold/25 blur-3xl"
                />
                <img
                  src={image}
                  alt={imageAlt || name}
                  className="absolute bottom-0 left-1/2 h-[94%] w-auto max-w-none -translate-x-1/2 object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,.45)]"
                  loading="lazy"
                  decoding="async"
                />
              </>
            ) : (
              <img
                src={image}
                alt={imageAlt || name}
                className="h-full w-full object-cover"
                style={{ objectPosition: imagePosition || "center" }}
                loading="lazy"
                decoding="async"
              />
            )}
          </div>
        ) : null}

        <div className="order-1 flex min-w-0 max-w-xl flex-col md:order-none">
          {kicker ? (
            <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.22em] text-burgundy">
              <span className="h-px w-10 bg-gold" aria-hidden="true" />
              {kicker}
            </p>
          ) : null}
          <h2 className="mt-5 font-serif text-5xl leading-[1.02] text-ink sm:text-6xl">
            {name}
            {accent ? <span className="block text-burgundy">{accent}</span> : null}
          </h2>
          {lead ? <p className="mt-5 max-w-xl font-serif text-lg leading-7 text-stone">{lead}</p> : null}
          <div
            className="my-5 h-px w-full bg-[linear-gradient(90deg,#D4AF37,rgba(212,175,55,.2),transparent)]"
            aria-hidden="true"
          />
          {paragraphs.filter(Boolean).map((paragraph, idx) => (
            <p key={idx} className="mt-3 text-[15px] leading-7 text-stone first-of-type:mt-0">
              {paragraph}
            </p>
          ))}
          {hasQuote ? (
            <p className="mt-5 flex items-start gap-3 font-serif text-[15px] italic leading-6 text-stone">
              <span className="mt-0.5 text-xl not-italic leading-none text-gold" aria-hidden="true">
                ✦
              </span>
              <span>
                {quoteLead} <strong className="not-italic text-burgundy">{quote}</strong>
              </span>
            </p>
          ) : null}
          {hasCta ? (
            isExternal ? (
              <a
                href={profileHref}
                target="_blank"
                rel="noreferrer"
                className="btn btn-burgundy mt-6 self-start text-white no-underline"
              >
                {profileLabel}
              </a>
            ) : (
              <Link to={profileHref} className="btn btn-burgundy mt-6 self-start text-white no-underline">
                {profileLabel}
              </Link>
            )
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function FounderSection() {
  const { home } = useSite();
  return <FeaturedPerson {...home.founderSection} />;
}

export function AbbotSection() {
  const { home } = useSite();
  return <FeaturedPerson {...home.abbotSection} />;
}
