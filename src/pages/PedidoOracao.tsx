import { FormEvent, useState } from "react";
import { PageHero } from "../components/Article";
import { PageBottomSlot, PageExtraContent, PageTopSlot, useDynamicRouteMeta } from "../components/PageBlocks";
import { apiFetch } from "../lib/api";

export function PedidoOracao() {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const meta = useDynamicRouteMeta("/pedido-de-oracao", {
    kicker: "Confie sua intenção",
    title: "Pedido de Oração",
    intro: "Envie sua intenção para oração. Todos os pedidos passam por moderação.",
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") || "").replace(/[<>]/g, "").trim().slice(0, 120),
      city: String(data.get("city") || "").replace(/[<>]/g, "").trim().slice(0, 80),
      request: String(data.get("request") || "").replace(/[<>]/g, "").trim().slice(0, 2000),
      publicId: data.get("publicId") === "on",
    };
    setStatus("sending");
    try {
      await apiFetch("/api/public/prayer-requests", {
        method: "POST",
        body: JSON.stringify(payload),
      });
      setStatus("sent");
      form.reset();
    } catch {
      setStatus("error");
    }
  }

  return (
    <>
      <PageHero
        kicker={meta.kicker}
        title={meta.title}
        intro={meta.intro}
        crumbs={[{ href: "/pedido-de-oracao", label: meta.title }]}
      />
      <PageTopSlot path="/pedido-de-oracao" />
      <PageExtraContent path="/pedido-de-oracao" />
      <section className="site-section mx-auto max-w-2xl px-4">
        {status === "sent" ? (
          <div className="mb-8 rounded-3xl border border-burgundy/20 bg-parchment p-5" role="status">
            Seu pedido foi registrado para moderação. A Igreja rezará por esta intenção.
          </div>
        ) : null}
        {status === "error" ? (
          <div className="mb-8 rounded-3xl border border-red-300 bg-red-50 p-5 text-red-900" role="alert">
            Não foi possível registrar o pedido agora. Tente novamente em instantes.
          </div>
        ) : null}
        <form onSubmit={onSubmit} className="space-y-5 rounded-3xl border border-burgundy/12 bg-white p-6 sm:p-8">
          <label className="block">
            <span className="mb-2 block text-sm font-bold">Nome</span>
            <input required name="name" maxLength={120} className="h-12 w-full rounded-xl border border-burgundy/15 px-4" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-bold">Cidade</span>
            <input required name="city" maxLength={80} className="h-12 w-full rounded-xl border border-burgundy/15 px-4" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-bold">Pedido</span>
            <textarea required name="request" maxLength={2000} rows={6} className="w-full rounded-xl border border-burgundy/15 px-4 py-3" />
          </label>
          <label className="flex items-center gap-3">
            <input name="publicId" type="checkbox" />
            <span>Desejo identificação pública</span>
          </label>
          <p className="text-sm text-muted">Os pedidos passam por moderação antes de qualquer publicação.</p>
          <button className="btn btn-burgundy" type="submit" disabled={status === "sending"}>
            {status === "sending" ? "Enviando…" : "Enviar para moderação"}
          </button>
        </form>
      </section>
      <PageBottomSlot path="/pedido-de-oracao" />
    </>
  );
}
