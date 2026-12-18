import { Link } from "react-router-dom";
import { useSite } from "../contexts/SiteContext";
import { trackEvent } from "../lib/analytics";

export function SupportContact() {
  const { data } = useSite();
  const general = data.general;

  return (
    <section className="site-section mx-auto grid w-full max-w-[1280px] gap-6 px-4 md:grid-cols-2">
      <div className="rounded-3xl border border-burgundy/10 bg-white p-8">
        <p className="kicker">{general.supportCardKicker}</p>
        <h2 className="mt-3 font-serif text-3xl">{general.supportCardTitle}</h2>
        <p className="mt-4 text-stone">{general.supportCardDescription}</p>
        <Link className="btn btn-burgundy mt-6" to={general.supportCardButtonHref || "/doacoes"}>
          {general.supportCardButtonLabel || "Apoie a Igreja"}
        </Link>
      </div>
      <div className="rounded-3xl border border-burgundy/10 bg-white p-8">
        <p className="kicker">{general.contactCardKicker}</p>
        <h2 className="mt-3 font-serif text-3xl">{general.contactCardTitle}</h2>
        <p className="mt-4 text-stone">{general.contactCardDescription}</p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <Link className="btn btn-burgundy" to="/contato">
            Contato
          </Link>
          <a
            className="btn btn-outline-dark"
            href={`https://wa.me/${general.monasteryWhatsapp}`}
            onClick={() => trackEvent("click_whatsapp", { community: "nova-iguacu" })}
          >
            WhatsApp do mosteiro
          </a>
        </div>
      </div>
    </section>
  );
}
