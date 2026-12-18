import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, Save, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { CatalogEntry, CatalogKind } from "@/types/cms";

const KINDS: { id: CatalogKind; label: string }[] = [
  { id: "news", label: "Notícias" },
  { id: "event", label: "Eventos / Agenda" },
  { id: "video", label: "Vídeos (YouTube)" },
  { id: "library", label: "Biblioteca (PDFs)" },
  { id: "formation", label: "Trilhas de Formação" },
];

export function AdminCatalogPage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();
  const [kind, setKind] = useState<CatalogKind>("news");
  const [editing, setEditing] = useState<CatalogEntry | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("igreja");
  const [summary, setSummary] = useState("");
  const [bodyText, setBodyText] = useState("");
  const [href, setHref] = useState("");
  const [image, setImage] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [author, setAuthor] = useState("");
  const [youtubeId, setYoutubeId] = useState("");
  const [fileUrl, setFileUrl] = useState("");
  const [visible, setVisible] = useState(true);

  const { data } = useQuery({
    queryKey: ["admin", "catalog"],
    queryFn: () => apiFetch<{ items: CatalogEntry[] }>("/api/admin/catalog"),
  });

  const items = (data?.items || []).filter((i) => i.kind === kind);

  const reset = () => {
    setEditing(null);
    setTitle("");
    setCategory(kind === "event" ? "eventos" : "igreja");
    setSummary("");
    setBodyText("");
    setHref("");
    setImage("");
    setEventDate("");
    setAuthor("");
    setYoutubeId("");
    setFileUrl("");
    setVisible(true);
  };

  const startEdit = (item: CatalogEntry) => {
    setEditing(item);
    setTitle(item.title);
    setCategory(item.category);
    setSummary(item.summary);
    setBodyText((item.body || []).join("\n\n"));
    setHref(item.href);
    setImage(item.image);
    setEventDate(item.eventDate);
    setAuthor(item.author);
    setYoutubeId(item.youtubeId);
    setFileUrl(item.fileUrl);
    setVisible(item.visible);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      kind,
      title,
      category,
      summary,
      body: bodyText
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean),
      href,
      image,
      eventDate,
      author,
      youtubeId,
      fileUrl,
      visible,
    };
    try {
      if (editing) {
        await apiFetch(`/api/admin/catalog/${editing.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Publicação atualizada!");
      } else {
        await apiFetch("/api/admin/catalog", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Publicação criada!");
      }
      reset();
      await queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
      await refreshSite();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (item: CatalogEntry) => {
    if (!window.confirm(`Excluir "${item.title}"?`)) return;
    await apiFetch(`/api/admin/catalog/${item.id}`, { method: "DELETE" });
    toast.success("Publicação excluída.");
    if (editing?.id === item.id) reset();
    await queryClient.invalidateQueries({ queryKey: ["admin", "catalog"] });
    await refreshSite();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Notícias, Eventos, Vídeos, Biblioteca & Formação</h1>
        <p className="mt-1 text-sm text-slate-600">
          Publique comunicados, agenda, vídeos do YouTube, documentos em PDF e links de formação.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            onClick={() => {
              setKind(k.id);
              reset();
            }}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              kind === k.id ? "bg-burgundy text-gold-soft" : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {items.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Nenhum item publicado nesta seção ainda.</p>
          ) : (
            items.map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{item.title}</p>
                  <p className="truncate text-xs text-slate-500">
                    {item.category} {item.eventDate ? `· ${item.eventDate}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button type="button" onClick={() => startEdit(item)} className="rounded-lg border border-slate-200 p-2 text-blue-700 hover:bg-blue-50">
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => handleDelete(item)} className="rounded-lg border border-slate-200 p-2 text-red-600 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleSave} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl font-bold">{editing ? "Editar Publicação" : "Nova Publicação"}</h2>
            {editing ? (
              <button type="button" onClick={reset} className="text-xs font-bold text-slate-500">
                Cancelar
              </button>
            ) : null}
          </div>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Categoria (ex: igreja)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input value={eventDate} onChange={(e) => setEventDate(e.target.value)} placeholder="Data (ex: 15/08/2026)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Autor / Fonte (opcional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <textarea rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Resumo" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <textarea rows={3} value={bodyText} onChange={(e) => setBodyText(e.target.value)} placeholder="Texto completo (opcional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <ImageUploadField label="Imagem de capa (opcional)" value={image} onChange={setImage} />
          {kind === "video" ? (
            <input value={youtubeId} onChange={(e) => setYoutubeId(e.target.value)} placeholder="ID do YouTube (ex: dQw4w9WgXcQ)" className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
          ) : null}
          {kind === "library" ? (
            <ImageUploadField label="Arquivo PDF / Documento" value={fileUrl} onChange={setFileUrl} acceptPdf />
          ) : null}
          <input value={href} onChange={(e) => setHref(e.target.value)} placeholder="Link / Rota (opcional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> Visível no portal
          </label>
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft">
            {editing ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {editing ? "Salvar" : "Publicar"}
          </button>
        </form>
      </div>
    </div>
  );
}
