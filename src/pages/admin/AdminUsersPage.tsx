import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { apiFetch } from "@/lib/api";
import type { AuditLog, User, UserRole } from "@/types/cms";

export function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("editor");

  const { data } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: () => apiFetch<{ users: User[]; auditLogs: AuditLog[] }>("/api/admin/users"),
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({ name, email, password, role }),
      });
      toast.success("Usuário criado com sucesso!");
      setName("");
      setEmail("");
      setPassword("");
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const toggleActive = async (u: User) => {
    await apiFetch(`/api/admin/users/${u.id}`, { method: "PUT", body: JSON.stringify({ active: !u.active }) });
    toast.success(u.active ? "Usuário desativado." : "Usuário ativado.");
    await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
  };

  const deleteUser = async (u: User) => {
    if (!window.confirm(`Excluir o usuário ${u.email}?`)) return;
    try {
      await apiFetch(`/api/admin/users/${u.id}`, { method: "DELETE" });
      toast.success("Usuário excluído.");
      await queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Usuários, Permissões & Auditoria</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gerencie a equipe administrativa com perfis RBAC (Administrador Geral, Editor de Conteúdo e Gestor da Loja).
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-serif text-xl font-bold">Usuários Cadastrados</h2>
          {(data?.users || []).map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  {u.name} {!u.active ? <span className="text-xs text-red-600">(Inativo)</span> : null}
                </p>
                <p className="text-xs text-slate-500">
                  {u.email} · perfil: <strong>{u.role}</strong>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleActive(u)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  {u.active ? "Desativar" : "Ativar"}
                </button>
                <button type="button" onClick={() => deleteUser(u)} className="rounded-lg border border-slate-200 p-1.5 text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={handleCreate} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="font-serif text-xl font-bold">Novo Usuário</h2>
          <input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Nome *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input required type="password" minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Senha (mín. 6 caracteres) *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
            <option value="admin">Administrador Geral</option>
            <option value="editor">Editor de Conteúdo</option>
            <option value="lojista">Gestor da Loja</option>
          </select>
          <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft">
            <Plus className="h-4 w-4" /> Criar Usuário
          </button>
        </form>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="font-serif text-xl font-bold">Logs de Auditoria</h2>
        <div className="mt-3 max-h-96 overflow-y-auto">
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
              {(data?.auditLogs || []).map((log) => (
                <tr key={log.id}>
                  <td className="whitespace-nowrap py-2 pr-4 text-slate-500">{log.createdAt}</td>
                  <td className="py-2 pr-4 font-semibold">{log.userName}</td>
                  <td className="py-2 pr-4 font-mono">{log.action}</td>
                  <td className="py-2 pr-4">{log.entityType}</td>
                  <td className="py-2 text-slate-600">{log.details || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
