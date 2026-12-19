import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Edit3, Eye, EyeOff, FilePlus2, Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { MenuItem, MenuLocation } from "@/types/cms";

const LOCATIONS: { id: MenuLocation; label: string; desc: string }[] = [
  { id: "header", label: "Menu Principal (Topo)", desc: "Barra principal de navegação exibida no cabeçalho e menu móvel." },
  { id: "footer_institutional", label: "Rodapé — Igreja", desc: "Coluna institucional no rodapé." },
  { id: "footer_learn", label: "Rodapé — Conhecer", desc: "Coluna de formação e conhecimento no rodapé." },
  { id: "footer_legal", label: "Rodapé — Legal", desc: "Links legais na faixa inferior." },
  { id: "mobile_cta", label: "Atalhos Móvel", desc: "Botões especiais no final do menu móvel." },
];

const ICONS = [
  "home",
  "church",
  "bishop",
  "clergy",
  "monastery",
  "parish",
  "liturgy",
  "pastoral",
  "joseph",
  "catechesis",
  "mission",
  "book",
  "calendar",
  "prayer",
  "door",
  "heart",
  "cross",
];

function contentEditorTarget(href: string): string | null {
  if (!href.startsWith("/")) return null;
  if (href === "/") return "/admin/identidade-home";
  if (href === "/igreja" || href === "/ortodoxia" || href === "/politica-de-privacidade" || href === "/termos-de-uso") {
    return "/admin/identidade-home?tab=hubs";
  }
  if (href === "/liturgia") return "/admin/liturgia-calendario?tab=liturgy";
  if (href === "/catequese") return "/admin/liturgia-calendario?tab=catechesis";
  if (href === "/missoes") return "/admin/liturgia-calendario?tab=missions";
  if (href === "/sacramentos") return "/admin/liturgia-calendario?tab=sacraments";
  if (href === "/calendario") return "/admin/liturgia-calendario?tab=calendar";
  if (href === "/arcebispos") {
    return "/admin/clero-comunidades?filter=diretoria";
  }
  if (href === "/clero" || href === "/igreja/hierarquia") {
    return "/admin/clero-comunidades?filter=conselho";
  }
  if (href === "/paroquias" || href === "/comunidades") {
    return "/admin/clero-comunidades";
  }
  if (href === "/loja") return "/admin/loja";
  if (href === "/perguntas-frequentes" || href === "/glossario") return "/admin/faq-glossario";
  if (href === "/noticias" || href === "/eventos" || href === "/videos" || href === "/biblioteca" || href === "/formacao") {
    return "/admin/publicacoes";
  }
  if (href === "/doacoes" || href === "/contato") return "/admin/identidade-home";
  if (href === "/pedido-de-oracao") return "/admin/solicitacoes";
  return `/admin/paginas?path=${encodeURIComponent(href)}`;
}

export function AdminMenusPage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [locationTab, setLocationTab] = useState<MenuLocation>("header");
  const [editing, setEditing] = useState<MenuItem | null>(null);

  const [label, setLabel] = useState("");
  const [href, setHref] = useState("");
  const [icon, setIcon] = useState("church");
  const [openInNewTab, setOpenInNewTab] = useState(false);
  const [visible, setVisible] = useState(true);
  const [createPage, setCreatePage] = useState(true);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "menus"],
    queryFn: () => apiFetch<{ menus: MenuItem[] }>("/api/admin/menus"),
  });

  const menus = (data?.menus || [])
    .filter((m) => m.location === locationTab)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);

  const resetForm = () => {
    setEditing(null);
    setLabel("");
    setHref("");
    setIcon("church");
    setOpenInNewTab(false);
    setVisible(true);
    setCreatePage(true);
  };

  const startEdit = (item: MenuItem) => {
    setEditing(item);
    setLabel(item.label);
    setHref(item.href);
    setIcon(item.icon || "church");
    setOpenInNewTab(item.openInNewTab);
    setVisible(item.visible);
    setCreatePage(false);
  };

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "menus"] });
    await queryClient.invalidateQueries({ queryKey: ["admin", "pages"] });
    await refreshSite();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiFetch(`/api/admin/menus/${editing.id}`, {
          method: "PUT",
          body: JSON.stringify({ location: locationTab, label, href, icon, openInNewTab, visible }),
        });
        toast.success("Item de menu atualizado!");
      } else {
        const res = await apiFetch<{ item?: MenuItem; menu?: MenuItem; createdPage?: { path: string } | null }>(
          "/api/admin/menus",
          {
            method: "POST",
            body: JSON.stringify({
              location: locationTab,
              label,
              href: href.trim() || undefined,
              icon,
              openInNewTab,
              visible,
              createPage,
            }),
          },
        );
        toast.success(
          res.createdPage
            ? `Menu e página "${res.createdPage.path}" criados com sucesso!`
            : "Item de menu adicionado!",
        );
      }
      resetForm();
      await invalidate();
    } catch (err: any) {
      toast.error(err.message || "Erro ao salvar menu.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleVisible = async (item: MenuItem) => {
    try {
      await apiFetch(`/api/admin/menus/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({ visible: !item.visible }),
      });
      toast.success(item.visible ? "Item ocultado." : "Item exibido no site.");
      await invalidate();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= menus.length) return;
    const reordered = [...menus];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    try {
      await apiFetch("/api/admin/menus/reorder", {
        method: "POST",
        body: JSON.stringify({
          items: reordered.map((m, idx) => ({ id: m.id, sortOrder: idx + 1 })),
        }),
      });
      await invalidate();
    } catch (err: any) {
      toast.error(err.message || "Erro ao reordenar.");
    }
  };

  const handleDelete = async (item: MenuItem) => {
    if (!window.confirm(`Excluir o menu "${item.label}"?`)) return;
    try {
      await apiFetch(`/api/admin/menus/${item.id}`, { method: "DELETE" });
      toast.success("Menu excluído.");
      if (editing?.id === item.id) resetForm();
      await invalidate();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const activeLoc = LOCATIONS.find((l) => l.id === locationTab)!;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Menus & Navegação Dinâmica</h1>
        <p className="mt-1 text-sm text-slate-600">
          Adicione, renomeie, reordene, oculte ou crie novas páginas vinculadas diretamente aos menus do site.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {LOCATIONS.map((loc) => (
          <button
            key={loc.id}
            type="button"
            onClick={() => {
              setLocationTab(loc.id);
              resetForm();
            }}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
              locationTab === loc.id
                ? "bg-burgundy text-gold-soft shadow-sm"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {loc.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Lista de menus */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-bold text-slate-900">{activeLoc.label}</h2>
              <p className="text-xs text-slate-500">{activeLoc.desc}</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
              {menus.length} itens
            </span>
          </div>

          {isLoading ? (
            <p className="py-6 text-center text-sm text-slate-500">Carregando menus...</p>
          ) : menus.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Nenhum item neste menu ainda.</p>
          ) : (
            <div className="space-y-2">
              {menus.map((item, idx) => {
                const editorUrl = contentEditorTarget(item.href);
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                      item.visible ? "border-slate-200 bg-white" : "border-slate-200 bg-slate-50 opacity-65"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{item.label}</span>
                        {!item.visible ? (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                            Oculto
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-slate-500">
                        {item.href} · ícone: {item.icon}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {editorUrl ? (
                        <button
                          type="button"
                          onClick={() => navigate(editorUrl)}
                          className="rounded-lg border border-burgundy/25 bg-burgundy/5 px-2.5 py-1.5 text-[11px] font-bold text-burgundy hover:bg-burgundy/10"
                          title="Editar conteúdo desta página"
                        >
                          Editar Conteúdo →
                        </button>
                      ) : null}
                      {item.href.startsWith("/") && item.href !== "/" && editorUrl && !editorUrl.startsWith("/admin/paginas") ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/paginas?path=${encodeURIComponent(item.href)}`)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                          title="Editar textos, seções e blocos de destaque desta rota"
                        >
                          Página & Destaques
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleMove(idx, -1)}
                        disabled={idx === 0}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        title="Subir"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMove(idx, 1)}
                        disabled={idx === menus.length - 1}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                        title="Descer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleVisible(item)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        title={item.visible ? "Ocultar" : "Exibir"}
                      >
                        {item.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(item)}
                        className="rounded-lg border border-slate-200 p-1.5 text-blue-700 hover:bg-blue-50"
                        title="Editar"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                        title="Excluir"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Formulário Criar / Editar */}
        <form onSubmit={handleSubmit} className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold text-slate-900">
              {editing ? `Editando: ${editing.label}` : "Novo Item de Menu"}
            </h2>
            {editing ? (
              <button type="button" onClick={resetForm} className="text-xs font-bold text-slate-500 hover:text-burgundy">
                Cancelar
              </button>
            ) : null}
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Rótulo do Menu *</label>
              <input
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex.: Projetos Sociais"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-burgundy focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                Rota / Link (deixe vazio para gerar automaticamente)
              </label>
              <input
                value={href}
                onChange={(e) => setHref(e.target.value)}
                placeholder="/projetos-sociais ou https://..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-burgundy focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Ícone</label>
              <select
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                {ICONS.map((ic) => (
                  <option key={ic} value={ic}>
                    {ic}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
              Exibir este item no site
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input type="checkbox" checked={openInNewTab} onChange={(e) => setOpenInNewTab(e.target.checked)} />
              Abrir em nova aba (para links externos)
            </label>

            {!editing ? (
              <label className="flex items-start gap-2 rounded-xl border border-burgundy/20 bg-ivory/70 p-3 text-xs font-semibold text-burgundy">
                <input
                  type="checkbox"
                  checked={createPage}
                  onChange={(e) => setCreatePage(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  <strong className="flex items-center gap-1">
                    <FilePlus2 className="h-3.5 w-3.5" />
                    Criar página editável automaticamente nesta rota
                  </strong>
                  <span className="mt-0.5 block font-normal text-slate-600">
                    Se a rota interna ainda não existir, uma página dinâmica será criada pronta para edição.
                  </span>
                </span>
              </label>
            ) : null}

            <button
              type="submit"
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft hover:bg-burgundy-light disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              {saving ? "Salvando..." : editing ? "Salvar Alterações" : "Adicionar ao Menu"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
