import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import type { PrayerRequestItem, VocationalMessageItem } from "@/types/cms";

export function AdminRequestsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<"prayers" | "vocational">("prayers");

  const { data, isLoading } = useQuery({
    queryKey: ["admin", "requests"],
    queryFn: () =>
      apiFetch<{ prayers: PrayerRequestItem[]; vocational: VocationalMessageItem[] }>("/api/admin/requests"),
  });

  const prayers = data?.prayers || [];
  const vocational = data?.vocational || [];

  const updatePrayer = async (id: number, status: PrayerRequestItem["status"]) => {
    await apiFetch(`/api/admin/prayer-requests/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
    toast.success("Status atualizado.");
    await queryClient.invalidateQueries({ queryKey: ["admin", "requests"] });
  };

  const deletePrayer = async (id: number) => {
    if (!window.confirm("Excluir este pedido de oração?")) return;
    await apiFetch(`/api/admin/prayer-requests/${id}`, { method: "DELETE" });
    toast.success("Pedido removido.");
    await queryClient.invalidateQueries({ queryKey: ["admin", "requests"] });
  };

  const updateVoc = async (id: number, status: VocationalMessageItem["status"]) => {
    await apiFetch(`/api/admin/vocational/${id}`, { method: "PUT", body: JSON.stringify({ status }) });
    toast.success("Status atualizado.");
    await queryClient.invalidateQueries({ queryKey: ["admin", "requests"] });
  };

  const deleteVoc = async (id: number) => {
    if (!window.confirm("Excluir esta mensagem vocacional?")) return;
    await apiFetch(`/api/admin/vocational/${id}`, { method: "DELETE" });
    toast.success("Mensagem removida.");
    await queryClient.invalidateQueries({ queryKey: ["admin", "requests"] });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Pedidos de Oração & Pastoral Vocacional</h1>
        <p className="mt-1 text-sm text-slate-600">
          Acompanhe e modere os pedidos enviados pelos fiéis e contatos vocacionais recebidos pelo portal.
        </p>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("prayers")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            tab === "prayers" ? "bg-burgundy text-gold-soft" : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Pedidos de Oração ({prayers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("vocational")}
          className={`rounded-xl px-4 py-2 text-xs font-bold ${
            tab === "vocational" ? "bg-burgundy text-gold-soft" : "border border-slate-200 bg-white text-slate-700"
          }`}
        >
          Pastoral Vocacional ({vocational.length})
        </button>
      </div>

      {isLoading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">Carregando...</div>
      ) : tab === "prayers" ? (
        <div className="space-y-3">
          {prayers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Nenhum pedido de oração recebido ainda.
            </div>
          ) : (
            prayers.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {item.name} {item.city ? `· ${item.city}` : ""}
                    </p>
                    <p className="text-xs text-slate-400">
                      {item.createdAt} · {item.publicId ? "Autorizou identificação pública" : "Intenção privada"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={item.status}
                      onChange={(e) => updatePrayer(item.id, e.target.value as PrayerRequestItem["status"])}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                    >
                      <option value="pending">Pendente</option>
                      <option value="prayed">Em oração</option>
                      <option value="approved">Aprovado</option>
                      <option value="archived">Arquivado</option>
                    </select>
                    <button type="button" onClick={() => deletePrayer(item.id)} className="rounded-lg border border-slate-200 p-1.5 text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.request}</p>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {vocational.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Nenhuma mensagem vocacional recebida ainda.
            </div>
          ) : (
            vocational.map((item) => (
              <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{item.name}</p>
                    <p className="text-xs text-slate-500">
                      {item.email} · WhatsApp: {item.whatsapp || "—"} · Tel: {item.phone || "—"}
                    </p>
                    <p className="text-xs text-slate-400">{item.createdAt}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.whatsapp ? (
                      <a
                        href={`https://wa.me/${item.whatsapp.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white"
                      >
                        WhatsApp
                      </a>
                    ) : null}
                    <select
                      value={item.status}
                      onChange={(e) => updateVoc(item.id, e.target.value as VocationalMessageItem["status"])}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-bold"
                    >
                      <option value="unread">Não lida</option>
                      <option value="read">Lida</option>
                      <option value="replied">Respondida</option>
                      <option value="archived">Arquivada</option>
                    </select>
                    <button type="button" onClick={() => deleteVoc(item.id)} className="rounded-lg border border-slate-200 p-1.5 text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">{item.message}</p>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
