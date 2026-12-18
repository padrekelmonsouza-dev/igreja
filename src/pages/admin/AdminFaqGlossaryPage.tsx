import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, Save, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { FaqEntry, GlossaryEntry } from "@/types/cms";

export function AdminFaqGlossaryPage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"faq" | "glossary">("faq");

  const [editFaq, setEditFaq] = useState<FaqEntry | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [faqHref, setFaqHref] = useState("");

  const [editGlos, setEditGlos] = useState<GlossaryEntry | null>(null);
  const [term, setTerm] = useState("");
  const [definition, setDefinition] = useState("");
  const [glosHref, setGlosHref] = useState("");

  const faqQuery = useQuery({
    queryKey: ["admin", "faq"],
    queryFn: () => apiFetch<{ items?: FaqEntry[]; faq?: FaqEntry[] }>("/api/admin/faq"),
  });

  const glosQuery = useQuery({
    queryKey: ["admin", "glossary"],
    queryFn: () => apiFetch<{ items?: GlossaryEntry[]; glossary?: GlossaryEntry[] }>("/api/admin/glossary"),
  });

  const faqList = faqQuery.data?.items || faqQuery.data?.faq || [];
  const glosList = glosQuery.data?.items || glosQuery.data?.glossary || [];

  const saveFaq = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editFaq) {
        await apiFetch(`/api/admin/faq/${editFaq.id}`, {
          method: "PUT",
          body: JSON.stringify({ question, answer, href: faqHref }),
        });
        toast.success("Pergunta atualizada!");
      } else {
        await apiFetch("/api/admin/faq", {
          method: "POST",
          body: JSON.stringify({ question, answer, href: faqHref }),
        });
        toast.success("Pergunta adicionada!");
      }
      setEditFaq(null);
      setQuestion("");
      setAnswer("");
      setFaqHref("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "faq"] });
      await refreshSite();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteFaq = async (id: number) => {
    if (!window.confirm("Excluir esta pergunta?")) return;
    await apiFetch(`/api/admin/faq/${id}`, { method: "DELETE" });
    toast.success("Pergunta removida.");
    await queryClient.invalidateQueries({ queryKey: ["admin", "faq"] });
    await refreshSite();
  };

  const saveGlos = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editGlos) {
        await apiFetch(`/api/admin/glossary/${editGlos.id}`, {
          method: "PUT",
          body: JSON.stringify({ term, definition, href: glosHref }),
        });
        toast.success("Verbete atualizado!");
      } else {
        await apiFetch("/api/admin/glossary", {
          method: "POST",
          body: JSON.stringify({ term, definition, href: glosHref }),
        });
        toast.success("Verbete adicionado!");
      }
      setEditGlos(null);
      setTerm("");
      setDefinition("");
      setGlosHref("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "glossary"] });
      await refreshSite();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteGlos = async (id: number) => {
    if (!window.confirm("Excluir este verbete?")) return;
    await apiFetch(`/api/admin/glossary/${id}`, { method: "DELETE" });
    toast.success("Verbete removido.");
    await queryClient.invalidateQueries({ queryKey: ["admin", "glossary"] });
    await refreshSite();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Perguntas Frequentes & Glossário</h1>
        <p className="mt-1 text-sm text-slate-600">Edite as dúvidas frequentes e os verbetes litúrgicos do portal.</p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("faq")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            tab === "faq" ? "bg-burgundy text-gold-soft" : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          FAQ ({faqList.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("glossary")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            tab === "glossary" ? "bg-burgundy text-gold-soft" : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Glossário ({glosList.length})
        </button>
      </div>

      {tab === "faq" ? (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="max-h-[70vh] space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {faqList.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">{item.question}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">{item.answer}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditFaq(item);
                      setQuestion(item.question);
                      setAnswer(item.answer);
                      setFaqHref(item.href || "");
                    }}
                    className="rounded-lg border border-slate-200 p-1.5 text-blue-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => deleteFaq(item.id)} className="rounded-lg border border-slate-200 p-1.5 text-red-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={saveFaq} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-serif text-xl font-bold">{editFaq ? "Editar Pergunta" : "Nova Pergunta"}</h2>
            <input required value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Pergunta *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea required rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Resposta *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input value={faqHref} onChange={(e) => setFaqHref(e.target.value)} placeholder="Link do artigo relacionado (opcional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft">
              {editFaq ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editFaq ? "Salvar Pergunta" : "Adicionar Pergunta"}
            </button>
          </form>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="max-h-[70vh] space-y-2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {glosList.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">{item.term}</p>
                  <p className="mt-1 text-xs text-slate-500">{item.definition}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditGlos(item);
                      setTerm(item.term);
                      setDefinition(item.definition);
                      setGlosHref(item.href || "");
                    }}
                    className="rounded-lg border border-slate-200 p-1.5 text-blue-700"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button type="button" onClick={() => deleteGlos(item.id)} className="rounded-lg border border-slate-200 p-1.5 text-red-600">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={saveGlos} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="font-serif text-xl font-bold">{editGlos ? "Editar Verbete" : "Novo Verbete"}</h2>
            <input required value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Termo *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea required rows={3} value={definition} onChange={(e) => setDefinition(e.target.value)} placeholder="Definição *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input value={glosHref} onChange={(e) => setGlosHref(e.target.value)} placeholder="Link relacionado (opcional)" className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm" />
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft">
              {editGlos ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editGlos ? "Salvar Verbete" : "Adicionar Verbete"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
