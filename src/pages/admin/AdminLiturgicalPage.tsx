import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { LiturgicalCardItem, LiturgicalContent } from "@/types/cms";

type LitTab = "liturgy" | "catechesis" | "missions" | "sacraments" | "calendar";

export function AdminLiturgicalPage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<LitTab>("liturgy");
  const [saving, setSaving] = useState(false);

  const { data } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => apiFetch<{ liturgical: LiturgicalContent }>("/api/admin/settings"),
  });

  const [lit, setLit] = useState<LiturgicalContent | null>(null);

  useEffect(() => {
    if (data?.liturgical && !lit) setLit(structuredClone(data.liturgical));
  }, [data]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!lit) return;
    setSaving(true);
    try {
      await apiFetch("/api/admin/settings/liturgical", {
        method: "PUT",
        body: JSON.stringify(lit),
      });
      await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      await refreshSite();
      toast.success("Conteúdo litúrgico salvo com sucesso!");
    } catch (err: any) {
      toast.error(err.message || "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  if (!lit) {
    return <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">Carregando conteúdo...</div>;
  }

  const renderCardsEditor = (
    title: string,
    cards: LiturgicalCardItem[],
    onChange: (next: LiturgicalCardItem[]) => void,
  ) => (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-serif text-xl font-bold text-slate-900">{title}</h3>
        <button
          type="button"
          onClick={() =>
            onChange([
              ...cards,
              {
                slug: `item-${Date.now()}`,
                kicker: "Destaque",
                title: "Novo Card",
                summary: "Resumo breve",
                image: "/media/hero-iconostase.jpg",
                body: ["Texto explicativo completo."],
              },
            ])
          }
          className="inline-flex items-center gap-1 rounded-xl border border-burgundy/25 bg-burgundy/5 px-3 py-1.5 text-xs font-bold text-burgundy"
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar Card
        </button>
      </div>
      <div className="space-y-4">
        {cards.map((card, idx) => (
          <div key={card.slug + idx} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-burgundy">Card {idx + 1}</span>
              <button
                type="button"
                onClick={() => onChange(cards.filter((_, i) => i !== idx))}
                className="text-xs font-bold text-red-600 hover:underline"
              >
                Remover
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={card.title}
                onChange={(e) => {
                  const next = [...cards];
                  next[idx] = { ...card, title: e.target.value };
                  onChange(next);
                }}
                placeholder="Título"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
              />
              <input
                value={card.kicker}
                onChange={(e) => {
                  const next = [...cards];
                  next[idx] = { ...card, kicker: e.target.value };
                  onChange(next);
                }}
                placeholder="Kicker"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>
            <input
              value={card.summary}
              onChange={(e) => {
                const next = [...cards];
                next[idx] = { ...card, summary: e.target.value };
                onChange(next);
              }}
              placeholder="Resumo"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <ImageUploadField
              label="Imagem"
              value={card.image}
              onChange={(url) => {
                const next = [...cards];
                next[idx] = { ...card, image: url };
                onChange(next);
              }}
            />
            <textarea
              rows={4}
              value={card.body.join("\n\n")}
              onChange={(e) => {
                const next = [...cards];
                next[idx] = { ...card, body: e.target.value.split(/\n\s*\n/).filter(Boolean) };
                onChange(next);
              }}
              placeholder="Parágrafos (separe com linha em branco)"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold text-slate-900">
            Liturgia, Catequese, Missões, Sacramentos & Calendário
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Edite todos os cards, ritos, caminhos, sacramentos em destaque, festas e jejuns litúrgicos.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-5 py-2.5 text-sm font-bold text-gold-soft hover:bg-burgundy-light"
        >
          <Save className="h-4 w-4" />
          {saving ? "Salvando..." : "Salvar Alterações"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "liturgy", label: "Liturgia" },
          { id: "catechesis", label: "Catequese" },
          { id: "missions", label: "Missões" },
          { id: "sacraments", label: "Sacramentos" },
          { id: "calendar", label: "Calendário Litúrgico" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as LitTab)}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              tab === t.id
                ? "bg-burgundy text-gold-soft"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {tab === "liturgy"
          ? renderCardsEditor("Ritos da Divina Liturgia", lit.liturgyRites, (next) =>
              setLit({ ...lit, liturgyRites: next }),
            )
          : null}

        {tab === "catechesis"
          ? renderCardsEditor("Caminhos da Catequese", lit.catechesisPaths, (next) =>
              setLit({ ...lit, catechesisPaths: next }),
            )
          : null}

        {tab === "missions"
          ? renderCardsEditor("Caminhos das Missões", lit.missionsPaths, (next) =>
              setLit({ ...lit, missionsPaths: next }),
            )
          : null}

        {tab === "sacraments" ? (
          <div className="space-y-4">
            <h3 className="font-serif text-xl font-bold text-slate-900">Os Sete Sacramentos em Destaque</h3>
            {lit.featuredSacraments.map((sac, idx) => (
              <div key={sac.slug} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={sac.title}
                    onChange={(e) => {
                      const next = [...lit.featuredSacraments];
                      next[idx] = { ...sac, title: e.target.value };
                      setLit({ ...lit, featuredSacraments: next });
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-bold"
                  />
                  <input
                    value={sac.kicker}
                    onChange={(e) => {
                      const next = [...lit.featuredSacraments];
                      next[idx] = { ...sac, kicker: e.target.value };
                      setLit({ ...lit, featuredSacraments: next });
                    }}
                    className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <input
                  value={sac.summary}
                  onChange={(e) => {
                    const next = [...lit.featuredSacraments];
                    next[idx] = { ...sac, summary: e.target.value };
                    setLit({ ...lit, featuredSacraments: next });
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <ImageUploadField
                    label="Imagem Poster"
                    value={sac.poster}
                    onChange={(url) => {
                      const next = [...lit.featuredSacraments];
                      next[idx] = { ...sac, poster: url };
                      setLit({ ...lit, featuredSacraments: next });
                    }}
                  />
                  <ImageUploadField
                    label="Vídeo (MP4 opcional)"
                    value={sac.video || ""}
                    onChange={(url) => {
                      const next = [...lit.featuredSacraments];
                      next[idx] = { ...sac, video: url || undefined };
                      setLit({ ...lit, featuredSacraments: next });
                    }}
                    acceptVideo
                  />
                </div>
                <textarea
                  rows={3}
                  value={sac.body.join("\n\n")}
                  onChange={(e) => {
                    const next = [...lit.featuredSacraments];
                    next[idx] = { ...sac, body: e.target.value.split(/\n\s*\n/).filter(Boolean) };
                    setLit({ ...lit, featuredSacraments: next });
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            ))}
          </div>
        ) : null}

        {tab === "calendar" ? (
          <div className="space-y-6">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nota Oficial do Calendário Patrístico</label>
              <textarea
                rows={3}
                value={lit.calendarNote}
                onChange={(e) => setLit({ ...lit, calendarNote: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl font-bold text-slate-900">Grandes Festas</h3>
                <button
                  type="button"
                  onClick={() =>
                    setLit({
                      ...lit,
                      majorFeasts: [...lit.majorFeasts, { name: "Nova Festa", description: "Descrição" }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-burgundy/25 px-2.5 py-1 text-xs font-bold text-burgundy"
                >
                  <Plus className="h-3.5 w-3.5" /> Festa
                </button>
              </div>
              {lit.majorFeasts.map((f, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <input
                    value={f.name}
                    onChange={(e) => {
                      const next = [...lit.majorFeasts];
                      next[idx] = { ...f, name: e.target.value };
                      setLit({ ...lit, majorFeasts: next });
                    }}
                    className="w-48 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    value={f.description}
                    onChange={(e) => {
                      const next = [...lit.majorFeasts];
                      next[idx] = { ...f, description: e.target.value };
                      setLit({ ...lit, majorFeasts: next });
                    }}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setLit({ ...lit, majorFeasts: lit.majorFeasts.filter((_, i) => i !== idx) })}
                    className="text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-xl font-bold text-slate-900">Períodos de Jejum</h3>
                <button
                  type="button"
                  onClick={() =>
                    setLit({
                      ...lit,
                      liturgicalFasts: [...lit.liturgicalFasts, { name: "Novo Jejum", description: "Descrição" }],
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-burgundy/25 px-2.5 py-1 text-xs font-bold text-burgundy"
                >
                  <Plus className="h-3.5 w-3.5" /> Jejum
                </button>
              </div>
              {lit.liturgicalFasts.map((f, idx) => (
                <div key={idx} className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <input
                    value={f.name}
                    onChange={(e) => {
                      const next = [...lit.liturgicalFasts];
                      next[idx] = { ...f, name: e.target.value };
                      setLit({ ...lit, liturgicalFasts: next });
                    }}
                    className="w-48 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                  />
                  <input
                    value={f.description}
                    onChange={(e) => {
                      const next = [...lit.liturgicalFasts];
                      next[idx] = { ...f, description: e.target.value };
                      setLit({ ...lit, liturgicalFasts: next });
                    }}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setLit({ ...lit, liturgicalFasts: lit.liturgicalFasts.filter((_, i) => i !== idx) })}
                    className="text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </form>
  );
}
