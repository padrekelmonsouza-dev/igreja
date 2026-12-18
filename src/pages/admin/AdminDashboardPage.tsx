import { useQuery } from "@tanstack/react-query";
import { BookOpen, FileText, HeartHandshake, ListTree, Newspaper, ShoppingBag, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { apiFetch } from "@/lib/api";
import type { AuditLog } from "@/types/cms";

interface DashboardResponse {
  counts: {
    menus: number;
    pages: number;
    clergy: number;
    communities: number;
    catalog: number;
    products: number;
    faq: number;
    glossary: number;
    pendingPrayers: number;
    unreadVocational: number;
    users: number;
  };
  recentLogs?: AuditLog[];
  recentAudit?: AuditLog[];
}

export function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "dashboard"],
    queryFn: () => apiFetch<DashboardResponse>("/api/admin/dashboard"),
  });

  const c = data?.counts;
  const logs = data?.recentLogs || data?.recentAudit || [];

  const cards = [
    { label: "Itens de Menu", value: c?.menus ?? "—", to: "/admin/menus", icon: ListTree, accent: "bg-burgundy text-gold-soft" },
    { label: "Páginas & Artigos", value: c?.pages ?? "—", to: "/admin/paginas", icon: FileText, accent: "bg-amber-600 text-white" },
    { label: "Clero & Comunidades", value: c ? `${c.clergy} / ${c.communities}` : "—", to: "/admin/clero-comunidades", icon: BookOpen, accent: "bg-emerald-700 text-white" },
    { label: "Publicações", value: c?.catalog ?? "—", to: "/admin/publicacoes", icon: Newspaper, accent: "bg-blue-700 text-white" },
    { label: "Produtos da Loja", value: c?.products ?? "—", to: "/admin/loja", icon: ShoppingBag, accent: "bg-purple-700 text-white" },
    {
      label: "Orações / Vocacional",
      value: c ? `${c.pendingPrayers} / ${c.unreadVocational}` : "—",
      to: "/admin/solicitacoes",
      icon: HeartHandshake,
      accent: "bg-rose-700 text-white",
    },
    { label: "Usuários Ativos", value: c?.users ?? "—", to: "/admin/usuarios", icon: Users, accent: "bg-slate-800 text-white" },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Visão Geral do Portal</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie todos os menus, páginas, seções litúrgicas, clero, comunidades, loja e solicitações do site.
        </p>
      </div>

      {isLoading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">Carregando indicadores...</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                to={card.to}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-burgundy/40"
              >
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${card.accent}`}>
                  <Icon className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{card.label}</p>
                  <p className="mt-1 font-serif text-2xl font-bold text-slate-900">{card.value}</p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="font-serif text-2xl font-bold text-slate-900">Atividades Recentes</h2>
        {logs.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">Nenhuma atividade registrada ainda.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Data</th>
                  <th className="py-2 pr-4">Usuário</th>
                  <th className="py-2 pr-4">Ação</th>
                  <th className="py-2 pr-4">Entidade</th>
                  <th className="py-2">Detalhes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="whitespace-nowrap py-2.5 pr-4 text-slate-500">{log.createdAt}</td>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">{log.userName}</td>
                    <td className="py-2.5 pr-4">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px]">{log.action}</span>
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">{log.entityType}</td>
                    <td className="py-2.5 text-slate-600">{log.details || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
