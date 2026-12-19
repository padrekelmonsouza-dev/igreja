import { Link } from "react-router-dom";
import { useSite } from "../contexts/SiteContext";
import { BibleCard } from "./BibleCard";

export const DEFAULT_KNOW_ORTHODOXY = {
  kicker: "Conheça a Ortodoxia",
  title: "Fé, liturgia e Tradição Apostólica.",
  topics: [
    { href: "/ortodoxia/o-que-e-a-ortodoxia", title: "O que é a Ortodoxia?" },
    { href: "/liturgia", title: "Liturgia" },
    { href: "/ortodoxia/icones", title: "Ícones" },
    { href: "/ortodoxia/santos", title: "Santos" },
  ],
  celebrationsKicker: "Próximas celebrações",
  celebrationsTitle: "A vida da Igreja se mede pela liturgia.",
  celebrationsDescription:
    "Horários e datas específicas devem ser confirmados com cada comunidade.",
  nextBoxKicker: "Próxima celebração",
  nextBoxTitle: "Confirme com a comunidade local",
  nextBoxDescription:
    "A agenda oficial de ofícios será publicada quando a Secretaria disponibilizar os horários.",
  primaryCtaLabel: "Ver calendário litúrgico",
  primaryCtaHref: "/calendario",
  secondaryCtaLabel: "Encontrar comunidade",
  secondaryCtaHref: "/comunidades",
};

export function KnowOrthodoxy() {
  const { data, general, home } = useSite();
  const phone = data.communities[0]?.phone || general.monasteryPhone;
  const cfg = { ...DEFAULT_KNOW_ORTHODOXY, ...(home.knowOrthodoxy || {}) };
  const topics = cfg.topics?.length ? cfg.topics : DEFAULT_KNOW_ORTHODOXY.topics;

  return (
    <section id="conheca-a-ortodoxia" className="site-section mx-auto w-full max-w-[1280px] px-4">
      <div className="grid items-stretch gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,24rem)]">
        <div className="flex h-full min-h-0 flex-col rounded-[2rem] bg-white p-6 text-[#6E121C] shadow-card sm:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#6E121C]">{cfg.kicker}</p>
          <h2 className="mt-3 font-serif text-4xl text-[#6E121C]">{cfg.title}</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {topics.map((item, idx) => (
              <Link
                key={`${item.href}-${idx}`}
                to={item.href}
                className="rounded-2xl bg-ivory p-5 text-[#6E121C] ring-1 ring-burgundy/10 hover:bg-parchment"
              >
                <h3 className="font-serif text-2xl text-[#6E121C]">{item.title}</h3>
              </Link>
            ))}
          </div>
          <p className="mt-8 text-[11px] font-bold uppercase tracking-[0.28em] text-[#6E121C]">
            {cfg.celebrationsKicker}
          </p>
          <h3 className="mt-3 font-serif text-3xl leading-tight text-[#6E121C]">{cfg.celebrationsTitle}</h3>
          <p className="mt-3 text-[#6E121C]">
            {cfg.celebrationsDescription} {phone ? `Contato: ${phone}.` : ""}
          </p>
          <div className="mt-5 rounded-2xl bg-ivory p-5 ring-1 ring-burgundy/10">
            <p className="text-sm uppercase tracking-[0.2em] text-[#6E121C]">{cfg.nextBoxKicker}</p>
            <p className="mt-2 font-serif text-2xl text-[#6E121C]">{cfg.nextBoxTitle}</p>
            <p className="mt-2 text-[#6E121C]">{cfg.nextBoxDescription}</p>
          </div>
          <div className="mt-auto flex flex-col gap-3 pt-6 sm:flex-row">
            {cfg.primaryCtaLabel ? (
              <Link className="btn btn-burgundy" to={cfg.primaryCtaHref || "/calendario"}>
                {cfg.primaryCtaLabel}
              </Link>
            ) : null}
            {cfg.secondaryCtaLabel ? (
              <Link className="btn btn-outline-dark" to={cfg.secondaryCtaHref || "/comunidades"}>
                {cfg.secondaryCtaLabel}
              </Link>
            ) : null}
          </div>
        </div>
        <BibleCard />
      </div>
    </section>
  );
}
