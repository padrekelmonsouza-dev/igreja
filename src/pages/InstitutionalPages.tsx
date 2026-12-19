import { Link } from "react-router-dom";
import { PageHero } from "../components/Article";
import { PageBottomSlot, PageExtraContent, PageTopSlot, useDynamicRouteMeta } from "../components/PageBlocks";
import { OfficialNotice } from "../components/ShareBar";
import { useSite } from "../contexts/SiteContext";
import { whatsappUrl } from "../data/communities";
import { trackEvent } from "../lib/analytics";

export function Doacoes() {
  const { home } = useSite();
  const meta = useDynamicRouteMeta("/doacoes", {
    kicker: home.donationsKicker,
    title: home.donationsTitle,
    intro: home.donationsIntro,
  });

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/doacoes", label: meta.title }]}
      />
      <PageTopSlot path="/doacoes" />
      <PageExtraContent path="/doacoes" />
      <section className="site-section mx-auto w-full max-w-site space-y-6 px-4">
        {home.donationsNotice ? <OfficialNotice>{home.donationsNotice}</OfficialNotice> : null}
        {home.donationsPixKey ? (
          <div className="rounded-3xl border border-gold/40 bg-parchment/70 p-6">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-burgundy">Chave PIX Oficial</p>
            <p className="mt-2 font-mono text-lg font-bold text-ink">{home.donationsPixKey}</p>
          </div>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          {home.donationsProjects.map((item) => (
            <article key={item.title} className="rounded-3xl border border-burgundy/10 bg-white p-6">
              <h2 className="font-serif text-2xl">{item.title}</h2>
              <p className="mt-2 text-stone">{item.text}</p>
            </article>
          ))}
        </div>
        <Link className="btn btn-burgundy" to="/contato">
          Falar com a Igreja
        </Link>
      </section>
      <PageBottomSlot path="/doacoes" />
    </>
  );
}

export function Contato() {
  const { data, general } = useSite();
  const monastery = data.communities[0];
  const meta = useDynamicRouteMeta("/contato", {
    kicker: "Contato",
    title: "Fale conosco",
    intro: "Utilize os contatos oficiais publicados pelo portal.",
  });

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/contato", label: meta.title }]}
      />
      <PageTopSlot path="/contato" />
      <PageExtraContent path="/contato" />
      <section className="site-section mx-auto grid w-full max-w-site gap-6 px-4 md:grid-cols-2">
        <article className="rounded-3xl border border-burgundy/10 bg-white p-6">
          <h2 className="font-serif text-2xl">{monastery?.name || general.name}</h2>
          <p className="mt-3">{general.monasteryAddress}</p>
          <p className="mt-2">
            Telefone / WhatsApp:{" "}
            <a
              className="underline underline-offset-4"
              href={`tel:${general.monasteryWhatsapp}`}
              onClick={() => trackEvent("click_phone", { community: monastery?.slug || "principal" })}
            >
              {general.monasteryPhone}
            </a>
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a
              className="btn btn-burgundy"
              href={whatsappUrl(monastery?.whatsapp || general.monasteryWhatsapp)}
              onClick={() => trackEvent("click_whatsapp", { community: monastery?.slug || "principal" })}
            >
              WhatsApp
            </a>
            {monastery ? (
              <Link className="btn btn-outline-dark" to={`/comunidades/${monastery.slug}`}>
                Ver comunidade
              </Link>
            ) : null}
          </div>
        </article>
        <article className="rounded-3xl border border-burgundy/10 bg-white p-6">
          <h2 className="font-serif text-2xl">Pedidos de oração</h2>
          <p className="mt-3 text-stone">Envie uma intenção. Os pedidos passam por moderação antes de qualquer publicação.</p>
          <Link className="btn btn-burgundy mt-5" to="/pedido-de-oracao">
            Enviar pedido
          </Link>
        </article>
      </section>
      <PageBottomSlot path="/contato" />
    </>
  );
}

export function PoliticaPrivacidade() {
  const { hubs } = useSite();
  return (
    <>
      <PageHero
        kicker="Legal"
        title="Política de privacidade"
        intro={hubs.privacyIntro}
        crumbs={[{ href: "/politica-de-privacidade", label: "Política de privacidade" }]}
      />
      <PageTopSlot path="/politica-de-privacidade" />
      <article className="prose-church site-section mx-auto w-full max-w-site px-4">
        {hubs.privacySections.map((sec) => (
          <section key={sec.title} className="mb-6">
            <h2>{sec.title}</h2>
            {sec.body.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </section>
        ))}
      </article>
      <PageBottomSlot path="/politica-de-privacidade" />
    </>
  );
}

export function TermosUso() {
  const { hubs } = useSite();
  return (
    <>
      <PageHero
        kicker="Legal"
        title="Termos de uso"
        intro={hubs.termsIntro}
        crumbs={[{ href: "/termos-de-uso", label: "Termos de uso" }]}
      />
      <PageTopSlot path="/termos-de-uso" />
      <article className="prose-church site-section mx-auto w-full max-w-site px-4">
        {hubs.termsSections.map((sec) => (
          <section key={sec.title} className="mb-6">
            <h2>{sec.title}</h2>
            {sec.body.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </section>
        ))}
      </article>
      <PageBottomSlot path="/termos-de-uso" />
    </>
  );
}
