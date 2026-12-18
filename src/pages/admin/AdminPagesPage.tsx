import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Plus, Save, Search, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { FeaturedBlockEditor, createEmptyFeaturedBlock } from "@/components/admin/FeaturedBlockEditor";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { normalizePagePath, resolveFeaturedBlocks, useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { DynamicPage, FeaturedPersonBlock, HomePageContent, PageSection } from "@/types/cms";

const EMPTY_PAGE: Omit<DynamicPage, "id"> = {
  path: "",
  kicker: "Associação Theotokos",
  title: "",
  intro: "",
  description: "",
  coverImage: "",
  category: "institucional",
  sections: [{ title: "Apresentação", body: [""] }],
  related: [],
  published: true,
  sortOrder: 99,
};

export function AdminPagesPage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const targetPath = params.get("path") || "";

  const [filter, setFilter] = useState("");
  const [selectedId, setSelectedId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<Omit<DynamicPage, "id">>(EMPTY_PAGE);
  const [pageFeaturedBlocks, setPageFeaturedBlocks] = useState<FeaturedPersonBlock[]>([]);
  const [featuredDirty, setFeaturedDirty] = useState(false);
  const [relatedText, setRelatedText] = useState("");
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "pages"],
    queryFn: () => apiFetch<{ pages: DynamicPage[] }>("/api/admin/pages"),
  });

  const { data: settingsData } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () => apiFetch<{ home: HomePageContent }>("/api/admin/settings"),
  });

  const pages = data?.pages || [];
  const appliedTargetRef = useRef<string>("");

  const syncFeaturedForPath = (path: string, homeData?: HomePageContent) => {
    const source = homeData || settingsData?.home;
    if (!source || !path) {
      setPageFeaturedBlocks([]);
      setFeaturedDirty(false);
      return;
    }
    const clean = normalizePagePath(path);
    const matching = resolveFeaturedBlocks(source).filter((b) => normalizePagePath(b.pagePath || "") === clean);
    setPageFeaturedBlocks(structuredClone(matching));
    setFeaturedDirty(false);
  };

  useEffect(() => {
    if (settingsData?.home && form.path && !featuredDirty) {
      syncFeaturedForPath(form.path, settingsData.home);
    }
  }, [settingsData?.home, selectedId]);

  useEffect(() => {
    if (!pages.length) return;
    if (targetPath && appliedTargetRef.current !== targetPath) {
      appliedTargetRef.current = targetPath;
      const cleanTarget = normalizePagePath(targetPath);
      const found = pages.find((p) => normalizePagePath(p.path) === cleanTarget);
      if (found) {
        selectPage(found);
      } else {
        setSelectedId("new");
        setForm({ ...EMPTY_PAGE, path: cleanTarget, title: cleanTarget.replace(/^\//, "").replace(/-/g, " ") });
        setRelatedText("");
        syncFeaturedForPath(cleanTarget);
      }
      return;
    }
    if (selectedId === null) {
      selectPage(pages[0]);
    }
  }, [pages, targetPath]);

  const selectPage = (page: DynamicPage) => {
    setSelectedId(page.id);
    setForm({
      path: page.path,
      kicker: page.kicker,
      title: page.title,
      intro: page.intro,
      description: page.description,
      coverImage: page.coverImage,
      category: page.category,
      sections: page.sections.length ? page.sections.map((s) => ({ ...s, body: [...s.body] })) : [{ title: "", body: [""] }],
      related: [...page.related],
      published: page.published,
      sortOrder: page.sortOrder,
    });
    setRelatedText(page.related.join(", "));
    syncFeaturedForPath(page.path);
  };

  const startNew = () => {
    setSelectedId("new");
    setForm({ ...EMPTY_PAGE, sections: [{ title: "Conteúdo", body: [""] }] });
    setRelatedText("");
    setPageFeaturedBlocks([]);
    setFeaturedDirty(false);
  };

  const updateSection = (idx: number, patch: Partial<PageSection>) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const addSection = () => {
    setForm((prev) => ({ ...prev, sections: [...prev.sections, { title: "Nova Seção", body: [""] }] }));
  };

  const removeSection = (idx: number) => {
    setForm((prev) => ({ ...prev, sections: prev.sections.filter((_, i) => i !== idx) }));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      ...form,
      sections: form.sections
        .map((s) => ({
          title: s.title.trim(),
          image: s.image?.trim() || undefined,
          body: s.body.map((p) => p.trim()).filter(Boolean),
        }))
        .filter((s) => s.title || s.body.length),
      related: relatedText
        .split(",")
        .map((r) => r.trim())
        .filter(Boolean),
    };
    try {
      let savedPage: DynamicPage | null = null;
      if (selectedId === "new") {
        const res = await apiFetch<{ page: DynamicPage }>("/api/admin/pages", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        savedPage = res.page;
      } else if (typeof selectedId === "number") {
        const res = await apiFetch<{ page: DynamicPage }>(`/api/admin/pages/${selectedId}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        savedPage = res.page;
      }

      if (savedPage && featuredDirty && settingsData?.home) {
        const cleanPath = normalizePagePath(savedPage.path);
        const existingAll = resolveFeaturedBlocks(settingsData.home);
        const others = existingAll.filter((b) => normalizePagePath(b.pagePath || "") !== cleanPath);
        const cleanedPageBlocks = pageFeaturedBlocks.map((b) => ({
          ...b,
          pagePath: cleanPath,
          paragraphs: b.paragraphs.map((p) => p.trim()).filter(Boolean),
        }));
        const nextAll = [...others, ...cleanedPageBlocks];
        const mosteiroBlock = nextAll.find((b) => normalizePagePath(b.pagePath || "") === "/mosteiro");
        const ordemBlock = nextAll.find((b) => normalizePagePath(b.pagePath || "") === "/ordem-de-sao-jose");

        await apiFetch("/api/admin/settings/home", {
          method: "PUT",
          body: JSON.stringify({
            ...settingsData.home,
            featuredBlocks: nextAll,
            abbotSection: mosteiroBlock || settingsData.home.abbotSection,
            founderSection: ordemBlock || settingsData.home.founderSection,
          }),
        });
        await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
        setFeaturedDirty(false);
      }

      if (savedPage) {
        toast.success(
          selectedId === "new"
            ? `Página "${savedPage.title}" criada com sucesso!`
            : "Página e destaques atualizados com sucesso!",
        );
        await queryClient.invalidateQueries({ queryKey: ["admin", "pages"] });
        await refreshSite();
        selectPage(savedPage);
      }
    } catch (err: any) {
      toast.error(err.message || "Erro ao salvar página.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (typeof selectedId !== "number") return;
    if (!window.confirm(`Excluir permanentemente a página "${form.title}" (${form.path})?`)) return;
    try {
      await apiFetch(`/api/admin/pages/${selectedId}`, { method: "DELETE" });
      toast.success("Página excluída.");
      setSelectedId(null);
      await queryClient.invalidateQueries({ queryKey: ["admin", "pages"] });
      await refreshSite();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const filteredPages = pages.filter((p) =>
    `${p.title} ${p.path} ${p.category}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-serif text-3xl font-bold text-slate-900">Páginas & Artigos Dinâmicos</h1>
          <p className="mt-1 text-sm text-slate-600">
            Edite qualquer página institucional, de formação ou de novos menus, com seções, parágrafos e imagens.
          </p>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-4 py-2.5 text-xs font-bold text-gold-soft hover:bg-burgundy-light"
        >
          <Plus className="h-4 w-4" />
          Nova Página
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* Lista lateral de páginas */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Filtrar por título ou rota..."
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-xs focus:border-burgundy focus:outline-none"
            />
          </div>

          {isLoading ? (
            <p className="py-4 text-center text-xs text-slate-500">Carregando...</p>
          ) : (
            <div className="max-h-[70vh] space-y-1.5 overflow-y-auto pr-1">
              {filteredPages.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectPage(p)}
                  className={`block w-full rounded-xl border px-3 py-2.5 text-left transition ${
                    selectedId === p.id
                      ? "border-burgundy bg-burgundy/5 text-burgundy"
                      : "border-slate-100 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <p className="truncate text-xs font-bold">{p.title}</p>
                  <p className="truncate text-[11px] text-slate-500">{p.path}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Editor completo */}
        <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <h2 className="font-serif text-2xl font-bold text-slate-900">
              {selectedId === "new" ? "Criar Nova Página" : `Editando: ${form.title}`}
            </h2>
            <div className="flex items-center gap-2">
              {typeof selectedId === "number" && form.path ? (
                <a
                  href={form.path}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Abrir página <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : null}
              {typeof selectedId === "number" ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1 rounded-xl border border-red-200 px-3 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Excluir
                </button>
              ) : null}
            </div>
          </div>

          {form.path === "/quem-somos" ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
              <p>
                <strong>Bloco especial de introdução:</strong> além das seções e destaques abaixo,{" "}
                <code>/quem-somos</code> exibe o bloco editorial de abertura da página.
              </p>
              <Link
                to="/admin/identidade-home?tab=home"
                className="inline-flex items-center gap-1 rounded-lg bg-burgundy px-3 py-1.5 text-xs font-bold text-gold-soft hover:bg-burgundy-light"
              >
                Editar Introdução Quem Somos →
              </Link>
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Título da Página *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Rota / URL (ex.: /quem-somos) *</label>
              <input
                required
                value={form.path}
                onChange={(e) => setForm({ ...form, path: e.target.value })}
                placeholder="/minha-pagina"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Kicker (Subtítulo superior)</label>
              <input
                value={form.kicker}
                onChange={(e) => setForm({ ...form, kicker: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Categoria</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="institucional">Institucional</option>
                <option value="ortodoxia">Ortodoxia</option>
                <option value="formacao">Formação</option>
                <option value="pastoral">Pastoral</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Introdução / Resumo</label>
            <textarea
              rows={2}
              value={form.intro}
              onChange={(e) => setForm({ ...form, intro: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <ImageUploadField
            label="Imagem de Capa (opcional)"
            value={form.coverImage}
            onChange={(url) => setForm({ ...form, coverImage: url })}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Descrição SEO (Google)</label>
              <input
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Páginas Relacionadas (rotas separadas por vírgula)
              </label>
              <input
                value={relatedText}
                onChange={(e) => setRelatedText(e.target.value)}
                placeholder="/liturgia, /comunidades, /quem-somos"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={form.published}
              onChange={(e) => setForm({ ...form, published: e.target.checked })}
            />
            Página publicada e visível ao público
          </label>

          {/* Blocos de Destaque desta página */}
          <div className="space-y-4 border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-bold text-slate-900">
                  Blocos de Destaque ({pageFeaturedBlocks.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Card visual com foto e apresentação (como o do fundador) exibido no topo ou no final desta página.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = form.path ? normalizePagePath(form.path) : "/";
                  setPageFeaturedBlocks((prev) => [...prev, createEmptyFeaturedBlock(target)]);
                  setFeaturedDirty(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-burgundy px-3.5 py-2 text-xs font-bold text-gold-soft hover:bg-burgundy-light"
              >
                <Plus className="h-3.5 w-3.5" /> Adicionar Bloco de Destaque
              </button>
            </div>

            {pageFeaturedBlocks.length > 0 ? (
              <div className="space-y-4">
                {pageFeaturedBlocks.map((block, idx) => (
                  <FeaturedBlockEditor
                    key={block.id || idx}
                    index={idx}
                    total={pageFeaturedBlocks.length}
                    value={block}
                    hidePageSelector
                    onChange={(next) => {
                      setPageFeaturedBlocks((prev) => prev.map((item, i) => (i === idx ? next : item)));
                      setFeaturedDirty(true);
                    }}
                    onRemove={() => {
                      if (!window.confirm(`Remover o bloco de destaque "${block.name || `#${idx + 1}`}" desta página?`)) {
                        return;
                      }
                      setPageFeaturedBlocks((prev) => prev.filter((_, i) => i !== idx));
                      setFeaturedDirty(true);
                    }}
                    onMove={(dir) => {
                      const target = idx + dir;
                      if (target < 0 || target >= pageFeaturedBlocks.length) return;
                      setPageFeaturedBlocks((prev) => {
                        const updated = [...prev];
                        const [moved] = updated.splice(idx, 1);
                        updated.splice(target, 0, moved);
                        return updated;
                      });
                      setFeaturedDirty(true);
                    }}
                  />
                ))}
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-500">
                Esta página ainda não tem blocos de destaque. Clique em <strong>Adicionar Bloco de Destaque</strong> para inserir um.
              </p>
            )}
          </div>

          {/* Seções de conteúdo */}
          <div className="space-y-4 border-t border-slate-200 pt-5">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-bold text-slate-900">Seções de Conteúdo</h3>
              <button
                type="button"
                onClick={addSection}
                className="inline-flex items-center gap-1 rounded-xl border border-burgundy/25 bg-burgundy/5 px-3 py-1.5 text-xs font-bold text-burgundy hover:bg-burgundy/10"
              >
                <Plus className="h-3.5 w-3.5" /> Adicionar Seção
              </button>
            </div>

            {form.sections.map((sec, idx) => (
              <div key={idx} className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-burgundy">Seção {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() => removeSection(idx)}
                    className="text-xs font-bold text-red-600 hover:underline"
                  >
                    Remover seção
                  </button>
                </div>
                <input
                  value={sec.title}
                  onChange={(e) => updateSection(idx, { title: e.target.value })}
                  placeholder="Título da seção"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                />
                <ImageUploadField
                  label="Imagem da seção (opcional)"
                  value={sec.image || ""}
                  onChange={(url) => updateSection(idx, { image: url })}
                />
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Parágrafos (separe cada parágrafo por uma linha em branco)
                  </label>
                  <textarea
                    rows={5}
                    value={sec.body.join("\n\n")}
                    onChange={(e) =>
                      updateSection(idx, {
                        body: e.target.value.split(/\n\s*\n/),
                      })
                    }
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-6"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-gold-soft shadow-sm hover:bg-burgundy-light disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? "Salvando..." : "Salvar Página"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
