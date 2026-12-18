import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { StoreCategoryItem, StoreProductItem } from "@/types/cms";

interface StoreResponse {
  categories: StoreCategoryItem[];
  products: StoreProductItem[];
  storeConfig?: {
    storeWhatsapp: string;
    storeKicker: string;
    storeTitle: string;
    storeSubtitle: string;
    storePixKey: string;
  };
  settings?: {
    storeWhatsapp: string;
    storeKicker: string;
    storeTitle: string;
    storeSubtitle: string;
    storePixKey: string;
  };
}

export function AdminStorePage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ["admin", "store"],
    queryFn: () => apiFetch<StoreResponse>("/api/admin/store"),
  });

  const [storeWhatsapp, setStoreWhatsapp] = useState("");
  const [storeKicker, setStoreKicker] = useState("");
  const [storeTitle, setStoreTitle] = useState("");
  const [storeSubtitle, setStoreSubtitle] = useState("");
  const [storePixKey, setStorePixKey] = useState("");
  const [newCatLabel, setNewCatLabel] = useState("");

  const [editing, setEditing] = useState<StoreProductItem | null>(null);
  const [name, setName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [category, setCategory] = useState("livros");
  const [badge, setBadge] = useState("");
  const [image, setImage] = useState("/media/logo-theotokos-card.webp");
  const [price, setPrice] = useState("");
  const [summary, setSummary] = useState("");
  const [descText, setDescText] = useState("");
  const [detailsText, setDetailsText] = useState("");
  const [active, setActive] = useState(true);

  useEffect(() => {
    const cfg = data?.storeConfig || data?.settings;
    if (cfg && !storeTitle) {
      setStoreWhatsapp(cfg.storeWhatsapp || "");
      setStoreKicker(cfg.storeKicker || "");
      setStoreTitle(cfg.storeTitle || "");
      setStoreSubtitle(cfg.storeSubtitle || "");
      setStorePixKey(cfg.storePixKey || "");
    }
  }, [data]);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ["admin", "store"] });
    await refreshSite();
  };

  const saveConfig = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/store/config", {
        method: "PUT",
        body: JSON.stringify({ storeWhatsapp, storeKicker, storeTitle, storeSubtitle, storePixKey }),
      });
      toast.success("Configurações da loja atualizadas!");
      await invalidate();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const addCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatLabel.trim()) return;
    try {
      await apiFetch("/api/admin/store/categories", {
        method: "POST",
        body: JSON.stringify({ label: newCatLabel }),
      });
      setNewCatLabel("");
      toast.success("Categoria adicionada!");
      await invalidate();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteCategory = async (id: number) => {
    await apiFetch(`/api/admin/store/categories/${id}`, { method: "DELETE" });
    toast.success("Categoria removida.");
    await invalidate();
  };

  const resetProd = () => {
    setEditing(null);
    setName("");
    setSubtitle("");
    setCategory(data?.categories[0]?.slug || "livros");
    setBadge("");
    setImage("/media/logo-theotokos-card.webp");
    setPrice("");
    setSummary("");
    setDescText("");
    setDetailsText("");
    setActive(true);
  };

  const startEdit = (p: StoreProductItem) => {
    setEditing(p);
    setName(p.name);
    setSubtitle(p.subtitle);
    setCategory(p.category);
    setBadge(p.badge);
    setImage(p.image);
    setPrice(p.price !== null ? String(p.price) : "");
    setSummary(p.summary);
    setDescText(p.description.join("\n\n"));
    setDetailsText(p.details.map((d) => `${d.label}: ${d.value}`).join("\n"));
    setActive(p.active);
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    const details = detailsText
      .split("\n")
      .map((line) => {
        const [label, ...rest] = line.split(":");
        return label && rest.length ? { label: label.trim(), value: rest.join(":").trim() } : null;
      })
      .filter(Boolean);
    const payload = {
      name,
      subtitle,
      category,
      badge,
      image,
      price: price.trim() === "" ? null : Number(price.replace(",", ".")),
      summary,
      description: descText
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean),
      details,
      active,
    };
    try {
      if (editing) {
        await apiFetch(`/api/admin/store/products/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Produto atualizado!");
      } else {
        await apiFetch("/api/admin/store/products", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Produto cadastrado!");
      }
      resetProd();
      await invalidate();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteProduct = async (p: StoreProductItem) => {
    if (!window.confirm(`Excluir o produto "${p.name}"?`)) return;
    await apiFetch(`/api/admin/store/products/${p.id}`, { method: "DELETE" });
    toast.success("Produto removido.");
    if (editing?.id === p.id) resetProd();
    await invalidate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Loja & Produtos</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie vitrine, produtos, preços, categorias, WhatsApp de pedidos e chave PIX.
        </p>
      </div>

      {/* Configs + Categorias */}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <form onSubmit={saveConfig} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-serif text-xl font-bold">Configurações da Loja</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">WhatsApp de Pedidos (DDI+DDD+Número)</label>
              <input value={storeWhatsapp} onChange={(e) => setStoreWhatsapp(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Chave PIX (opcional)</label>
              <input value={storePixKey} onChange={(e) => setStorePixKey(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Kicker</label>
              <input value={storeKicker} onChange={(e) => setStoreKicker(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Título da Vitrine</label>
              <input value={storeTitle} onChange={(e) => setStoreTitle(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <textarea rows={2} value={storeSubtitle} onChange={(e) => setStoreSubtitle(e.target.value)} placeholder="Subtítulo da loja" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-gold-soft">
            <Save className="h-3.5 w-3.5" /> Salvar Configurações
          </button>
        </form>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-serif text-xl font-bold">Categorias</h2>
          <form onSubmit={addCategory} className="flex gap-2">
            <input value={newCatLabel} onChange={(e) => setNewCatLabel(e.target.value)} placeholder="Nova categoria..." className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-xl bg-burgundy px-3 py-2 text-xs font-bold text-gold-soft">
              Adicionar
            </button>
          </form>
          <div className="space-y-1.5">
            {(data?.categories || []).map((c) => (
              <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-xs">
                <span className="font-bold">
                  {c.label} <span className="font-mono font-normal text-slate-400">({c.slug})</span>
                </span>
                <button type="button" onClick={() => deleteCategory(c.id)} className="text-red-600">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Produtos */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-serif text-xl font-bold">Produtos ({data?.products.length ?? 0})</h2>
          {(data?.products || []).map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
              <div className="flex min-w-0 items-center gap-3">
                <img src={p.image} alt="" className="h-14 w-12 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{p.name}</p>
                  <p className="text-xs text-slate-500">
                    {p.category} · {p.price !== null ? `R$ ${p.price.toFixed(2)}` : "Sob consulta"}{" "}
                    {!p.active ? "· Inativo" : ""}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <button type="button" onClick={() => startEdit(p)} className="rounded-lg border border-slate-200 p-2 text-blue-700">
                  <Edit3 className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => deleteProduct(p)} className="rounded-lg border border-slate-200 p-2 text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={saveProduct} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold">{editing ? `Editando: ${editing.name}` : "Novo Produto"}</h2>
            {editing ? (
              <button type="button" onClick={resetProd} className="text-xs font-bold text-slate-500">
                Cancelar
              </button>
            ) : null}
          </div>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome do produto *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Subtítulo" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-3 gap-2">
            <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-xl border border-slate-300 bg-white px-2.5 py-2 text-xs">
              {(data?.categories || []).map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
            <input value={badge} onChange={(e) => setBadge(e.target.value)} placeholder="Selo (ex: Novo)" className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
            <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="Preço (vazio=consulta)" className="rounded-xl border border-slate-300 px-2.5 py-2 text-xs" />
          </div>
          <ImageUploadField label="Foto do Produto" value={image} onChange={setImage} />
          <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Resumo curto" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <textarea rows={3} value={descText} onChange={(e) => setDescText(e.target.value)} placeholder="Descrição completa (parágrafos separados por linha em branco)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <textarea rows={3} value={detailsText} onChange={(e) => setDetailsText(e.target.value)} placeholder={"Detalhes (1 por linha, ex:)\nAutor: Padre Kelmon\nFormato: Livro impresso"} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Produto ativo na loja
          </label>
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft">
            {editing ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editing ? "Salvar Produto" : "Adicionar Produto"}
          </button>
        </form>
      </div>
    </div>
  );
}
