import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { FeaturedBlockEditor, createEmptyFeaturedBlock } from "@/components/admin/FeaturedBlockEditor";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { normalizePagePath, resolveFeaturedBlocks, useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { DynamicPage, GeneralSiteSettings, HomePageContent, HubsContent } from "@/types/cms";

type TabId = "general" | "pastoral" | "home" | "featured" | "hubs";

export function AdminSiteHomePage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const initialTab = (params.get("tab") as TabId) || "general";
  const [tab, setTab] = useState<TabId>(initialTab);
  const [saving, setSaving] = useState(false);

  const { data } = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: () =>
      apiFetch<{ general: GeneralSiteSettings; home: HomePageContent; hubs: HubsContent }>("/api/admin/settings"),
  });

  const { data: pagesData } = useQuery({
    queryKey: ["admin", "pages"],
    queryFn: () => apiFetch<{ pages: DynamicPage[] }>("/api/admin/pages"),
  });

  const [general, setGeneral] = useState<GeneralSiteSettings | null>(null);
  const [home, setHome] = useState<HomePageContent | null>(null);
  const [hubs, setHubs] = useState<HubsContent | null>(null);

  useEffect(() => {
    const requested = params.get("tab") as TabId | null;
    if (requested && ["general", "pastoral", "home", "featured", "hubs"].includes(requested)) {
      setTab(requested);
    }
  }, [params]);

  useEffect(() => {
    if (data?.general && !general) setGeneral(structuredClone(data.general));
    if (data?.home && !home) {
      const cloned = structuredClone(data.home);
      cloned.featuredBlocks = resolveFeaturedBlocks(cloned);
      setHome(cloned);
    }
    if (data?.hubs && !hubs) setHubs(structuredClone(data.hubs));
  }, [data]);

  const saveSection = async (key: "general" | "home" | "hubs", payload: unknown) => {
    setSaving(true);
    try {
      await apiFetch(`/api/admin/settings/${key}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      await queryClient.invalidateQueries({ queryKey: ["admin", "settings"] });
      await refreshSite();
      toast.success("Configurações salvas e publicadas no site!");
    } catch (err: any) {
      toast.error(err.message || "Falha ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  if (!general || !home || !hubs) {
    return <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">Carregando configurações...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Identidade, Página Inicial & Hubs</h1>
        <p className="mt-1 text-sm text-slate-600">
          Altere a logo, nome, lema do banner, textos da Home, Pastoral Vocacional, Doações, Hubs e textos legais.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "general", label: "Identidade, Logo & Hero" },
          { id: "pastoral", label: "Contatos & Pastoral Vocacional" },
          { id: "home", label: "Blocos da Home & Quem Somos" },
          { id: "featured", label: "Blocos de Destaque" },
          { id: "hubs", label: "Hubs (Igreja/Ortodoxia) & Legal" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as TabId)}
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

      {tab === "general" ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            saveSection("general", general);
          }}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Nome Institucional</label>
              <input
                value={general.name}
                onChange={(e) => setGeneral({ ...general, name: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Título Principal do Banner (Hero)</label>
              <input
                value={general.motto}
                onChange={(e) => setGeneral({ ...general, motto: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Sínodo / Subtítulo</label>
              <input
                value={general.synod}
                onChange={(e) => setGeneral({ ...general, synod: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Título na Aba do Navegador</label>
              <input
                value={general.tabTitle}
                onChange={(e) => setGeneral({ ...general, tabTitle: e.target.value, homeTitle: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <ImageUploadField label="Logo do Site (Cabeçalho e Rodapé)" value={general.logo} onChange={(url) => setGeneral({ ...general, logo: url })} />
          <ImageUploadField label="Imagem de Fundo do Banner Principal (Hero)" value={general.heroImage} onChange={(url) => setGeneral({ ...general, heroImage: url, heroImageFallback: url })} />
          <ImageUploadField label="Imagem de Compartilhamento (WhatsApp / OG)" value={general.ogImage} onChange={(url) => setGeneral({ ...general, ogImage: url })} />

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Texto de Apresentação no Banner (Hero)</label>
            <textarea
              rows={2}
              value={general.heroLead}
              onChange={(e) => setGeneral({ ...general, heroLead: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Botão Hero 1 — Texto</label>
              <input
                value={general.heroPrimaryCtaLabel}
                onChange={(e) => setGeneral({ ...general, heroPrimaryCtaLabel: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Botão Hero 1 — Rota</label>
              <input
                value={general.heroPrimaryCtaHref}
                onChange={(e) => setGeneral({ ...general, heroPrimaryCtaHref: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Botão Hero 2 — Texto</label>
              <input
                value={general.heroSecondaryCtaLabel}
                onChange={(e) => setGeneral({ ...general, heroSecondaryCtaLabel: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Botão Hero 2 — Rota</label>
              <input
                value={general.heroSecondaryCtaHref}
                onChange={(e) => setGeneral({ ...general, heroSecondaryCtaHref: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Descrição Institucional no Rodapé</label>
            <textarea
              rows={2}
              value={general.footerDescription}
              onChange={(e) => setGeneral({ ...general, footerDescription: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-gold-soft hover:bg-burgundy-light"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Identidade"}
          </button>
        </form>
      ) : null}

      {tab === "pastoral" ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            saveSection("general", general);
          }}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h2 className="font-serif text-xl font-bold text-slate-900">Contatos Oficiais</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Telefone do Mosteiro</label>
              <input
                value={general.monasteryPhone}
                onChange={(e) => setGeneral({ ...general, monasteryPhone: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">WhatsApp (somente números com DDI)</label>
              <input
                value={general.monasteryWhatsapp}
                onChange={(e) => setGeneral({ ...general, monasteryWhatsapp: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-bold text-slate-700">Endereço do Mosteiro</label>
              <input
                value={general.monasteryAddress}
                onChange={(e) => setGeneral({ ...general, monasteryAddress: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">E-mail Pastoral Vocacional</label>
              <input
                value={general.vocationalEmail}
                onChange={(e) => setGeneral({ ...general, vocationalEmail: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <h2 className="border-t border-slate-100 pt-4 font-serif text-xl font-bold text-slate-900">Pastoral Vocacional</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Kicker</label>
              <input
                value={general.pastoralKicker}
                onChange={(e) => setGeneral({ ...general, pastoralKicker: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Título</label>
              <input
                value={general.pastoralTitle}
                onChange={(e) => setGeneral({ ...general, pastoralTitle: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Chamada Principal</label>
            <input
              value={general.pastoralHeadline}
              onChange={(e) => setGeneral({ ...general, pastoralHeadline: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-slate-700">Descrição</label>
            <textarea
              rows={2}
              value={general.pastoralDescription}
              onChange={(e) => setGeneral({ ...general, pastoralDescription: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <ImageUploadField
            label="Imagem de Fundo da Pastoral Vocacional"
            value={general.pastoralBgImage}
            onChange={(url) => setGeneral({ ...general, pastoralBgImage: url })}
          />

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-gold-soft hover:bg-burgundy-light"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Contatos & Pastoral"}
          </button>
        </form>
      ) : null}

      {tab === "home" ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            saveSection("home", home);
          }}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          {/* Atalhos da Home */}
          <div className="space-y-3">
            <h2 className="font-serif text-xl font-bold text-slate-900">Atalhos da Página Inicial</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {home.shortcuts.map((sc, idx) => (
                <div key={idx} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={sc.label}
                      onChange={(e) => {
                        const next = [...home.shortcuts];
                        next[idx] = { ...sc, label: e.target.value };
                        setHome({ ...home, shortcuts: next });
                      }}
                      placeholder="Título"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-bold"
                    />
                    <input
                      value={sc.href}
                      onChange={(e) => {
                        const next = [...home.shortcuts];
                        next[idx] = { ...sc, href: e.target.value };
                        setHome({ ...home, shortcuts: next });
                      }}
                      placeholder="/rota"
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <input
                    value={sc.description}
                    onChange={(e) => {
                      const next = [...home.shortcuts];
                      next[idx] = { ...sc, description: e.target.value };
                      setHome({ ...home, shortcuts: next });
                    }}
                    placeholder="Descrição"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Primeira Visita */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h2 className="font-serif text-xl font-bold text-slate-900">Bloco "Primeira Vez Aqui"</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={home.firstVisitTitle}
                onChange={(e) => setHome({ ...home, firstVisitTitle: e.target.value })}
                placeholder="Título"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={home.firstVisitCtaLabel}
                onChange={(e) => setHome({ ...home, firstVisitCtaLabel: e.target.value })}
                placeholder="Texto do botão"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={home.firstVisitDescription}
              onChange={(e) => setHome({ ...home, firstVisitDescription: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          {/* Último Evento & Vídeos */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h2 className="font-serif text-xl font-bold text-slate-900">Último Evento em Destaque</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={home.latestEventArticle.title}
                onChange={(e) =>
                  setHome({ ...home, latestEventArticle: { ...home.latestEventArticle, title: e.target.value } })
                }
                placeholder="Título da matéria"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={home.latestEventArticle.href}
                onChange={(e) =>
                  setHome({ ...home, latestEventArticle: { ...home.latestEventArticle, href: e.target.value } })
                }
                placeholder="URL da matéria"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={home.latestEventArticle.source}
                onChange={(e) =>
                  setHome({ ...home, latestEventArticle: { ...home.latestEventArticle, source: e.target.value } })
                }
                placeholder="Fonte"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={home.latestEventArticle.date}
                onChange={(e) =>
                  setHome({ ...home, latestEventArticle: { ...home.latestEventArticle, date: e.target.value } })
                }
                placeholder="Data"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={home.latestEventArticle.summary}
              onChange={(e) =>
                setHome({ ...home, latestEventArticle: { ...home.latestEventArticle, summary: e.target.value } })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <ImageUploadField
              label="Vídeo principal da Eparquia (MP4)"
              value={home.eparquiaVideo}
              onChange={(url) => setHome({ ...home, eparquiaVideo: url })}
              acceptVideo
            />
          </div>

          {/* Quem Somos Intro */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h2 className="font-serif text-xl font-bold text-slate-900">Introdução da Página "Quem Somos"</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={home.quemSomosIntro.titleLine1}
                onChange={(e) =>
                  setHome({ ...home, quemSomosIntro: { ...home.quemSomosIntro, titleLine1: e.target.value } })
                }
                placeholder="Título linha 1"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={home.quemSomosIntro.titleLine2}
                onChange={(e) =>
                  setHome({ ...home, quemSomosIntro: { ...home.quemSomosIntro, titleLine2: e.target.value } })
                }
                placeholder="Título linha 2 (destaque)"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={home.quemSomosIntro.lead}
              onChange={(e) =>
                setHome({ ...home, quemSomosIntro: { ...home.quemSomosIntro, lead: e.target.value } })
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <ImageUploadField
              label="Imagem da seção Quem Somos"
              value={home.quemSomosIntro.image}
              onChange={(url) => setHome({ ...home, quemSomosIntro: { ...home.quemSomosIntro, image: url } })}
            />
          </div>

          {/* Doações / PIX */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <h2 className="font-serif text-xl font-bold text-slate-900">Página de Doações & Chave PIX</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                value={home.donationsTitle}
                onChange={(e) => setHome({ ...home, donationsTitle: e.target.value })}
                placeholder="Título"
                className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={home.donationsPixKey}
                onChange={(e) => setHome({ ...home, donationsPixKey: e.target.value })}
                placeholder="Chave PIX oficial (opcional)"
                className="rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <textarea
              rows={2}
              value={home.donationsNotice}
              onChange={(e) => setHome({ ...home, donationsNotice: e.target.value })}
              placeholder="Aviso institucional de doações"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-gold-soft hover:bg-burgundy-light"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Conteúdo da Home"}
          </button>
        </form>
      ) : null}

      {tab === "featured" ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            const blocks = (home.featuredBlocks || []).map((b) => ({
              ...b,
              pagePath: normalizePagePath(b.pagePath || "/"),
              paragraphs: b.paragraphs.map((p) => p.trim()).filter(Boolean),
            }));
            const mosteiroBlock = blocks.find((b) => b.pagePath === "/mosteiro");
            const ordemBlock = blocks.find((b) => b.pagePath === "/ordem-de-sao-jose");
            saveSection("home", {
              ...home,
              featuredBlocks: blocks,
              abbotSection: mosteiroBlock || home.abbotSection,
              founderSection: ordemBlock || home.founderSection,
            });
          }}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="font-serif text-xl font-bold text-slate-900">Blocos de Destaque do Site</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Adicione, edite ou remova blocos visuais com foto e apresentação em qualquer página (incluindo /mosteiro, /ordem-de-sao-jose, Página Inicial ou novas páginas).
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setHome({
                  ...home,
                  featuredBlocks: [...(home.featuredBlocks || []), createEmptyFeaturedBlock("/mosteiro")],
                })
              }
              className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-4 py-2.5 text-xs font-bold text-gold-soft hover:bg-burgundy-light"
            >
              <Plus className="h-4 w-4" />
              Adicionar Bloco de Destaque
            </button>
          </div>

          {(home.featuredBlocks || []).length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
              <p className="text-sm text-slate-600">Nenhum bloco de destaque cadastrado.</p>
              <button
                type="button"
                onClick={() =>
                  setHome({
                    ...home,
                    featuredBlocks: [createEmptyFeaturedBlock("/mosteiro")],
                  })
                }
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-burgundy/30 bg-white px-4 py-2 text-xs font-bold text-burgundy hover:bg-burgundy/5"
              >
                <Plus className="h-3.5 w-3.5" /> Criar primeiro Bloco de Destaque
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {(home.featuredBlocks || []).map((block, idx, arr) => (
                <FeaturedBlockEditor
                  key={block.id || idx}
                  index={idx}
                  total={arr.length}
                  value={block}
                  pages={pagesData?.pages || []}
                  onChange={(next) => {
                    const updated = [...arr];
                    updated[idx] = next;
                    setHome({ ...home, featuredBlocks: updated });
                  }}
                  onRemove={() => {
                    if (!window.confirm(`Remover o bloco de destaque "${block.name || `#${idx + 1}`}"?`)) return;
                    setHome({ ...home, featuredBlocks: arr.filter((_, i) => i !== idx) });
                  }}
                  onMove={(dir) => {
                    const target = idx + dir;
                    if (target < 0 || target >= arr.length) return;
                    const updated = [...arr];
                    const [moved] = updated.splice(idx, 1);
                    updated.splice(target, 0, moved);
                    setHome({ ...home, featuredBlocks: updated });
                  }}
                />
              ))}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-gold-soft hover:bg-burgundy-light"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Blocos de Destaque"}
          </button>
        </form>
      ) : null}

      {tab === "hubs" ? (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            saveSection("hubs", hubs);
          }}
          className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          {(["igreja", "ortodoxia"] as const).map((hubKey) => (
            <div key={hubKey} className="space-y-3 border-b border-slate-100 pb-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Hub {hubKey === "igreja" ? "/igreja" : "/ortodoxia"}
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setHubs({
                      ...hubs,
                      [hubKey]: {
                        ...hubs[hubKey],
                        items: [...hubs[hubKey].items, { href: "/", title: "Novo Card", text: "Descrição" }],
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-burgundy/25 px-2.5 py-1 text-xs font-bold text-burgundy"
                >
                  <Plus className="h-3.5 w-3.5" /> Card
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  value={hubs[hubKey].title}
                  onChange={(e) => setHubs({ ...hubs, [hubKey]: { ...hubs[hubKey], title: e.target.value } })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={hubs[hubKey].intro}
                  onChange={(e) => setHubs({ ...hubs, [hubKey]: { ...hubs[hubKey], intro: e.target.value } })}
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid gap-2 md:grid-cols-2">
                {hubs[hubKey].items.map((item, idx) => (
                  <div key={idx} className="flex flex-col gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="flex items-center gap-2">
                      <input
                        value={item.title}
                        onChange={(e) => {
                          const next = [...hubs[hubKey].items];
                          next[idx] = { ...item, title: e.target.value };
                          setHubs({ ...hubs, [hubKey]: { ...hubs[hubKey], items: next } });
                        }}
                        className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                      />
                      <input
                        value={item.href}
                        onChange={(e) => {
                          const next = [...hubs[hubKey].items];
                          next[idx] = { ...item, href: e.target.value };
                          setHubs({ ...hubs, [hubKey]: { ...hubs[hubKey], items: next } });
                        }}
                        className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1 font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setHubs({
                            ...hubs,
                            [hubKey]: {
                              ...hubs[hubKey],
                              items: hubs[hubKey].items.filter((_, i) => i !== idx),
                            },
                          })
                        }
                        className="text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      value={item.text}
                      onChange={(e) => {
                        const next = [...hubs[hubKey].items];
                        next[idx] = { ...item, text: e.target.value };
                        setHubs({ ...hubs, [hubKey]: { ...hubs[hubKey], items: next } });
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-gold-soft hover:bg-burgundy-light"
          >
            <Save className="h-4 w-4" />
            {saving ? "Salvando..." : "Salvar Hubs & Legal"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
