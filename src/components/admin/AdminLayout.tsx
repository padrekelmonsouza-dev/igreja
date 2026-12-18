import {
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Globe,
  HelpCircle,
  HeartHandshake,
  KeyRound,
  LayoutDashboard,
  ListTree,
  LogOut,
  Menu,
  Newspaper,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, NavLink, Outlet } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { UserRole } from "@/types/cms";

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador Geral",
  editor: "Editor de Conteúdo",
  lojista: "Gestor da Loja",
};

interface NavEntry {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
  end?: boolean;
}

const ADMIN_NAV: NavEntry[] = [
  { to: "/admin", label: "Visão Geral", icon: LayoutDashboard, roles: ["admin", "editor", "lojista"], end: true },
  { to: "/admin/menus", label: "Menus & Navegação", icon: ListTree, roles: ["admin", "editor"] },
  { to: "/admin/paginas", label: "Páginas & Artigos", icon: FileText, roles: ["admin", "editor"] },
  { to: "/admin/identidade-home", label: "Identidade, Home & Hubs", icon: Globe, roles: ["admin", "editor"] },
  { to: "/admin/liturgia-calendario", label: "Liturgia, Sacramentos & Cal.", icon: Calendar, roles: ["admin", "editor"] },
  { to: "/admin/clero-comunidades", label: "Diretoria, Conselho & Com.", icon: BookOpen, roles: ["admin", "editor"] },
  { to: "/admin/publicacoes", label: "Notícias, Vídeos & Agenda", icon: Newspaper, roles: ["admin", "editor"] },
  { to: "/admin/faq-glossario", label: "FAQ & Glossário", icon: HelpCircle, roles: ["admin", "editor"] },
  { to: "/admin/loja", label: "Loja & Produtos", icon: ShoppingBag, roles: ["admin", "lojista"] },
  { to: "/admin/solicitacoes", label: "Orações & Vocacional", icon: HeartHandshake, roles: ["admin", "editor"] },
  { to: "/admin/usuarios", label: "Usuários & Auditoria", icon: Users, roles: ["admin"] },
];

export function AdminLayout() {
  const { user, isLoading, logout } = useAuth();
  const { general } = useSite();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwModalOpen, setPwModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-burgundy/20 border-t-burgundy" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/admin/login" replace />;
  }

  const allowedNav = ADMIN_NAV.filter((n) => n.roles.includes(user.role));

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/auth/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      toast.success("Senha alterada com sucesso!");
      setPwModalOpen(false);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err: any) {
      toast.error(err.message || "Falha ao alterar senha.");
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-100 font-sans text-slate-900">
      {/* Sidebar Desktop */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-[#2b090e] text-white lg:flex">
        <div className="h-1.5 w-full bg-[linear-gradient(90deg,#D4AF37,#F0D56A,#6E121C)]" />
        <div className="border-b border-white/10 px-5 py-4">
          <div className="inline-block rounded-xl bg-ivory px-3 py-1.5">
            <img src={general.logo} alt={general.name} className="h-8 w-auto object-contain" />
          </div>
          <p className="mt-2.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold-soft">
            Painel Administrativo
          </p>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {allowedNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                    isActive
                      ? "bg-burgundy text-gold-soft shadow-sm ring-1 ring-gold/40"
                      : "text-ivory/80 hover:bg-white/10 hover:text-white"
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4">
          <div className="mb-3">
            <p className="truncate text-xs font-bold text-white">{user.name}</p>
            <p className="truncate text-[11px] text-gold-soft">{ROLE_LABELS[user.role]}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setPwModalOpen(true)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-white/20 py-2 text-xs font-semibold text-ivory/90 hover:bg-white/10"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Senha
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-red-600/90 py-2 text-xs font-bold text-white hover:bg-red-600"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sair
            </button>
          </div>
        </div>
      </aside>

      {/* Sidebar Mobile */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            onClick={() => setSidebarOpen(false)}
            className="fixed inset-0 bg-slate-950/60"
          />
          <aside className="relative z-10 flex w-72 flex-col bg-[#2b090e] text-white">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <span className="font-serif text-lg font-bold text-gold-soft">{general.name}</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-ivory/70 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {allowedNav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-xs font-bold ${
                        isActive ? "bg-burgundy text-gold-soft" : "text-ivory/80 hover:bg-white/10"
                      }`
                    }
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </NavLink>
                );
              })}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden"
              aria-label="Abrir menu admin"
            >
              <Menu className="h-5 w-5" />
            </button>
            <p className="text-xs font-semibold text-slate-500">
              Logado como <strong className="text-slate-900">{user.name}</strong> ·{" "}
              <span className="font-bold text-burgundy">{ROLE_LABELS[user.role]}</span>
            </p>
          </div>

          <Link
            to="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 rounded-xl border border-burgundy/25 bg-burgundy/5 px-3.5 py-2 text-xs font-bold text-burgundy transition hover:bg-burgundy/10"
          >
            Ver Site Público
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>

      {/* Modal Alterar Senha */}
      {pwModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <form onSubmit={handleChangePassword} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-serif text-2xl font-bold text-slate-900">Alterar Minha Senha</h3>
            <div className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Senha Atual</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">Nova Senha (mínimo 6 caracteres)</label>
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPwModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600"
              >
                Cancelar
              </button>
              <button type="submit" className="rounded-xl bg-burgundy px-4 py-2 text-xs font-bold text-gold-soft">
                Salvar Nova Senha
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
