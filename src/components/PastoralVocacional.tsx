import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useSite } from "../contexts/SiteContext";
import { apiFetch } from "../lib/api";

function cleanField(value: FormDataEntryValue | null, max: number) {
  return String(value || "")
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, max);
}

function VocationalContactForm() {
  const { general } = useSite();
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: cleanField(data.get("name"), 120),
      whatsapp: cleanField(data.get("whatsapp"), 40),
      phone: cleanField(data.get("phone"), 40),
      email: cleanField(data.get("email"), 120),
      message: cleanField(data.get("message"), 2000),
    };

    setStatus("sending");

    try {
      await apiFetch("/api/public/vocational", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setStatus("sent");
      form.reset();
    } catch {
      const body = [
        `Nome: ${payload.name}`,
        `WhatsApp: ${payload.whatsapp}`,
        `Telefone: ${payload.phone}`,
        `E-mail: ${payload.email}`,
        "",
        payload.message,
      ].join("\n");
      window.location.href = `mailto:${general.vocationalEmail}?subject=${encodeURIComponent(
        "Pastoral Vocacional — contato pelo portal",
      )}&body=${encodeURIComponent(body)}`;
      setStatus("sent");
      form.reset();
    }
  }

  const fieldClass =
    "h-9 w-full rounded-lg border border-white/25 bg-white/10 px-3 text-sm text-white placeholder:text-white/50 outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/30";

  return (
    <form
      onSubmit={onSubmit}
      className="flex h-full min-h-0 min-w-0 w-full flex-col rounded-2xl bg-white/10 p-4 text-left text-white shadow-card backdrop-blur-md"
    >
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-gold-soft">Fale conosco</p>
      <div className="mt-3 grid min-h-0 flex-1 grid-rows-[auto_auto_auto_1fr] gap-2 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-ivory/90">Nome</span>
          <input required name="name" maxLength={120} autoComplete="name" className={fieldClass} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ivory/90">WhatsApp</span>
          <input required name="whatsapp" type="tel" maxLength={40} autoComplete="tel" className={fieldClass} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-ivory/90">Telefone</span>
          <input required name="phone" type="tel" maxLength={40} autoComplete="tel-national" className={fieldClass} />
        </label>
        <label className="block sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-ivory/90">E-mail</span>
          <input required name="email" type="email" maxLength={120} autoComplete="email" className={fieldClass} />
        </label>
        <label className="flex min-h-0 flex-col sm:col-span-2">
          <span className="mb-1 block text-xs font-semibold text-ivory/90">Mensagem</span>
          <textarea
            required
            name="message"
            maxLength={2000}
            rows={3}
            className="min-h-[5.5rem] w-full flex-1 rounded-lg border border-white/25 bg-white/10 px-3 py-2 text-sm text-white outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/30"
          />
        </label>
      </div>
      {status === "sent" ? (
        <p className="mt-3 text-sm leading-5 text-gold-soft" role="status">
          Mensagem registrada com sucesso! Nossa equipe pastoral entrará em contato.
        </p>
      ) : null}
      <button className="btn btn-gold mt-3 h-10 w-full px-5 text-sm sm:w-auto" type="submit" disabled={status === "sending"}>
        {status === "sending" ? "Enviando…" : "Enviar"}
      </button>
    </form>
  );
}

export function PastoralVocacional() {
  const { general } = useSite();
  return (
    <section id="pastoral-vocacional" className="full-bleed relative overflow-hidden text-white">
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat [background-attachment:fixed]"
        style={{ backgroundImage: `url(${general.pastoralBgImage || general.heroImage})` }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-burgundy/80" aria-hidden="true" />
      <div className="relative mx-auto grid w-full max-w-[1280px] grid-cols-1 items-stretch gap-5 px-4 py-8 lg:grid-cols-2 lg:gap-6">
        <div className="min-w-0 w-full">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-gold-soft">{general.pastoralKicker}</p>
          <h2 className="mt-2 font-serif text-4xl leading-[0.95] text-gold-soft sm:text-[2.75rem]">
            {general.pastoralTitle}
          </h2>
          <p className="mt-3 max-w-lg font-serif text-xl leading-snug text-white sm:text-2xl">
            {general.pastoralHeadline}
          </p>
          <p className="mt-3 max-w-lg text-sm leading-6 text-ivory/85">{general.pastoralDescription}</p>
          <ul className="mt-5 space-y-3">
            {(general.pastoralItems || []).map((item) => (
              <li key={item.title}>
                <p className="text-sm leading-5 text-ivory/85">
                  <span className="font-serif text-base font-bold text-gold-soft">{item.title}: </span>
                  {item.text}
                </p>
              </li>
            ))}
          </ul>
          <Link className="btn btn-gold mt-5 inline-flex h-10 px-5 text-sm" to="/contato">
            Conversar com um sacerdote
          </Link>
        </div>
        <div className="min-w-0 w-full">
          <VocationalContactForm />
        </div>
      </div>
    </section>
  );
}
