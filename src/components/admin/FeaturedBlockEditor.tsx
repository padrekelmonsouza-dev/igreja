import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { DynamicPage, FeaturedPersonBlock } from "@/types/cms";

export function createEmptyFeaturedBlock(pagePath = "/mosteiro"): FeaturedPersonBlock {
  return {
    id: `destaque-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    pagePath,
    position: "top",
    kicker: "Destaque",
    name: "",
    accent: "",
    image: "",
    imageAlt: "",
    cutout: false,
    lead: "",
    paragraphs: [""],
    quoteLead: "",
    quote: "",
    profileHref: "",
    profileLabel: "",
  };
}

interface FeaturedBlockEditorProps {
  index: number;
  total: number;
  value: FeaturedPersonBlock;
  pages?: DynamicPage[];
  hidePageSelector?: boolean;
  onChange: (next: FeaturedPersonBlock) => void;
  onRemove: () => void;
  onMove?: (dir: -1 | 1) => void;
}

export function FeaturedBlockEditor({
  index,
  total,
  value,
  pages = [],
  hidePageSelector = false,
  onChange,
  onRemove,
  onMove,
}: FeaturedBlockEditorProps) {
  const knownPaths = new Set(["/", ...pages.map((p) => p.path)]);
  const currentPath = value.pagePath || "/";

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
        <div>
          <span className="inline-flex items-center rounded-full bg-burgundy/10 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-burgundy">
            Bloco de Destaque #{index + 1}
          </span>
          <h3 className="mt-1 font-serif text-lg font-bold text-slate-900">
            {value.name || value.kicker || "Novo Bloco de Destaque"}
            {value.accent ? <span className="font-normal text-burgundy"> — {value.accent}</span> : null}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {onMove ? (
            <>
              <button
                type="button"
                disabled={index === 0}
                onClick={() => onMove(-1)}
                title="Mover para cima"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                disabled={index >= total - 1}
                onClick={() => onMove(1)}
                title="Mover para baixo"
                className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-35"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            </>
          ) : null}
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Remover
          </button>
        </div>
      </div>

      {/* Página de destino e posição */}
      <div className={`grid gap-3 ${hidePageSelector ? "sm:grid-cols-1" : "sm:grid-cols-3"}`}>
        {!hidePageSelector ? (
          <>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Página onde aparece</label>
              <select
                value={knownPaths.has(currentPath) ? currentPath : "__custom__"}
                onChange={(e) => {
                  if (e.target.value !== "__custom__") {
                    onChange({ ...value, pagePath: e.target.value });
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="/">Página Inicial (/)</option>
                {pages.map((p) => (
                  <option key={p.id} value={p.path}>
                    {p.title} ({p.path})
                  </option>
                ))}
                {!knownPaths.has(currentPath) ? (
                  <option value="__custom__">Outra rota ({currentPath})</option>
                ) : null}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Ou digite a rota manualmente</label>
              <input
                value={currentPath}
                onChange={(e) => onChange({ ...value, pagePath: e.target.value })}
                placeholder="/mosteiro"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
              />
            </div>
          </>
        ) : null}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Posição na Página</label>
          <select
            value={value.position || "top"}
            onChange={(e) => onChange({ ...value, position: e.target.value as "top" | "bottom" })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="top">Topo da página (antes do texto)</option>
            <option value="bottom">Final da página (após o texto)</option>
          </select>
        </div>
      </div>

      <ImageUploadField
        label="Foto em Destaque (opcional)"
        value={value.image}
        onChange={(url) => onChange({ ...value, image: url })}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Selo / Kicker</label>
          <input
            value={value.kicker}
            onChange={(e) => onChange({ ...value, kicker: e.target.value })}
            placeholder="Ex.: Fundador"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Título / Nome (Linha 1)</label>
          <input
            value={value.name}
            onChange={(e) => onChange({ ...value, name: e.target.value })}
            placeholder="Ex.: Padre Kelmon Luís"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Destaque em Vinho (Linha 2)</label>
          <input
            value={value.accent}
            onChange={(e) => onChange({ ...value, accent: e.target.value })}
            placeholder="Ex.: fundador da Associação Theotokos"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-bold text-slate-700">Texto de Introdução (Lead)</label>
        <textarea
          rows={2}
          value={value.lead}
          onChange={(e) => onChange({ ...value, lead: e.target.value })}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="block text-xs font-bold text-slate-700">Parágrafos do Bloco</label>
          <button
            type="button"
            onClick={() => onChange({ ...value, paragraphs: [...value.paragraphs, ""] })}
            className="inline-flex items-center gap-1 rounded-lg border border-burgundy/25 bg-white px-2.5 py-1 text-xs font-bold text-burgundy hover:bg-burgundy/5"
          >
            <Plus className="h-3.5 w-3.5" /> Parágrafo
          </button>
        </div>
        {value.paragraphs.map((p, idx) => (
          <div key={idx} className="flex items-start gap-2">
            <textarea
              rows={2}
              value={p}
              onChange={(e) => {
                const next = [...value.paragraphs];
                next[idx] = e.target.value;
                onChange({ ...value, paragraphs: next });
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => onChange({ ...value, paragraphs: value.paragraphs.filter((_, i) => i !== idx) })}
              className="mt-2 text-red-600 hover:text-red-700"
              title="Remover parágrafo"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Frase / Oração (início, opcional)</label>
          <input
            value={value.quoteLead}
            onChange={(e) => onChange({ ...value, quoteLead: e.target.value })}
            placeholder="Ex.: Santa Mãe de Deus,"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Frase / Oração (negrito, opcional)</label>
          <input
            value={value.quote}
            onChange={(e) => onChange({ ...value, quote: e.target.value })}
            placeholder="Ex.: rogai por nós."
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Texto do Botão (opcional)</label>
          <input
            value={value.profileLabel}
            onChange={(e) => onChange({ ...value, profileLabel: e.target.value })}
            placeholder="Ex.: Saiba mais"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">Link do Botão (opcional)</label>
          <input
            value={value.profileHref}
            onChange={(e) => onChange({ ...value, profileHref: e.target.value })}
            placeholder="/igreja/hierarquia/padre-kelmon-luis"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
          <input
            type="checkbox"
            checked={Boolean(value.cutout)}
            onChange={(e) => onChange({ ...value, cutout: e.target.checked })}
          />
          Foto recortada (PNG transparente sobre fundo vinho)
        </label>
        <div className="min-w-[200px] flex-1">
          <input
            value={value.imageAlt}
            onChange={(e) => onChange({ ...value, imageAlt: e.target.value })}
            placeholder="Descrição alternativa (alt) da imagem"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
        </div>
      </div>
    </div>
  );
}
