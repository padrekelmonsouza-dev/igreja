import { ArrowLeft, Lock, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useSite } from "@/contexts/SiteContext";

export function AdminLoginPage() {
  const { user, login } = useAuth();
  const { general } = useSite();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const logged = await login(email, password);
      toast.success(`Bem-vindo(a), ${logged.name}!`);
      navigate("/admin");
    } catch (err: any) {
      toast.error(err.message || "Falha na autenticação.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[radial-gradient(circle_at_top,#6E121C,#2b090e_70%)] px-4 py-12 font-sans">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="h-1.5 w-full bg-[linear-gradient(90deg,#D4AF37,#F0D56A,#6E121C)]" />
        <div className="p-7 sm:p-8">
          <div className="text-center">
            <img src={general.logo} alt={general.name} className="mx-auto h-12 w-auto object-contain" />
            <h1 className="mt-4 font-serif text-3xl font-bold text-ink">Painel Administrativo</h1>
            <p className="mt-1 text-xs text-slate-500">
              Gestão completa de menus, páginas, clero, comunidades, loja e equipe
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@theotokos.com.br"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-burgundy focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">Senha</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-burgundy focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-3.5 text-sm font-bold text-gold-soft shadow-md transition hover:bg-burgundy-light disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              {loading ? "Entrando..." : "Entrar no Painel"}
            </button>
          </form>

          {import.meta.env.DEV ? (
            <div className="mt-6 rounded-2xl border border-burgundy/15 bg-ivory/70 p-3.5 text-xs text-slate-700">
              <p className="mb-2 flex items-center gap-1.5 font-bold text-burgundy">
                <ShieldCheck className="h-4 w-4" />
                Acesso Rápido (Ambiente Local):
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setEmail("admin@theotokos.com.br");
                    setPassword("Theotokos@2026");
                  }}
                  className="rounded-lg border border-burgundy/20 bg-white px-2 py-1.5 font-bold text-burgundy hover:bg-parchment"
                >
                  Admin Geral
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("editor@theotokos.com.br");
                    setPassword("Editor@2026");
                  }}
                  className="rounded-lg border border-burgundy/20 bg-white px-2 py-1.5 font-bold text-burgundy hover:bg-parchment"
                >
                  Editor Site
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEmail("loja@theotokos.com.br");
                    setPassword("Loja@2026");
                  }}
                  className="rounded-lg border border-burgundy/20 bg-white px-2 py-1.5 font-bold text-burgundy hover:bg-parchment"
                >
                  Gestor Loja
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-6 text-center">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-burgundy">
              <ArrowLeft className="h-3.5 w-3.5" />
              Voltar ao site público
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
