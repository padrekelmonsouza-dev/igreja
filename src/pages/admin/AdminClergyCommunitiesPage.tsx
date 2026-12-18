import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import { useSite } from "@/contexts/SiteContext";
import { apiFetch } from "@/lib/api";
import type { ClergyCategory, ClergyMember, CommunityItem } from "@/types/cms";

const CLERGY_CATS: { value: ClergyCategory; label: string; short: string }[] = [
  { value: "arcebispo", label: "Diretoria Executiva (página /arcebispos)", short: "Diretoria (/arcebispos)" },
  { value: "presbitero", label: "Conselho / Presbítero / Padre (/clero)", short: "Conselho / Padre" },
  { value: "sacerdote-casado", label: "Sacerdote Casado (/clero)", short: "Sacerdote Casado" },
  { value: "sacerdote-monge", label: "Sacerdote Monge (/clero)", short: "Sacerdote Monge" },
  { value: "monastico", label: "Vida Monástica / Abade (/clero)", short: "Monástico" },
  { value: "seminarista", label: "Seminarista (/clero)", short: "Seminarista" },
];

const CAT_LABEL_MAP = Object.fromEntries(CLERGY_CATS.map((c) => [c.value, c.short])) as Record<ClergyCategory, string>;

export function AdminClergyCommunitiesPage() {
  const { refreshSite } = useSite();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<"clergy" | "communities">("clergy");
  const [clergyFilter, setClergyFilter] = useState<"all" | "diretoria" | "conselho">("all");

  // Clergy state
  const [editClergy, setEditClergy] = useState<ClergyMember | null>(null);
  const [cName, setCName] = useState("");
  const [cSlug, setCSlug] = useState("");
  const [cRole, setCRole] = useState("");
  const [cCat, setCCat] = useState<ClergyCategory>("arcebispo");

  useEffect(() => {
    const f = params.get("filter");
    if (f === "arcebispo" || f === "diretoria") {
      setTab("clergy");
      setClergyFilter("diretoria");
      setCCat("arcebispo");
    } else if (f === "conselho") {
      setTab("clergy");
      setClergyFilter("conselho");
      setCCat("presbitero");
    }
  }, [params]);
  const [cImage, setCImage] = useState("/media/logo-theotokos-card.webp");
  const [cSummary, setCSummary] = useState("");
  const [cFactsText, setCFactsText] = useState("");
  const [cBioText, setCBioText] = useState("");
  const [cVisible, setCVisible] = useState(true);

  // Community state
  const [editComm, setEditComm] = useState<CommunityItem | null>(null);
  const [mName, setMName] = useState("");
  const [mSlug, setMSlug] = useState("");
  const [mCity, setMCity] = useState("");
  const [mState, setMState] = useState("");
  const [mStateName, setMStateName] = useState("");
  const [mAddress, setMAddress] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mWhatsapp, setMWhatsapp] = useState("");
  const [mClergy, setMClergy] = useState("");
  const [mSchedule, setMSchedule] = useState("");
  const [mSummary, setMSummary] = useState("");
  const [mVisible, setMVisible] = useState(true);

  const clergyQuery = useQuery({
    queryKey: ["admin", "clergy"],
    queryFn: () => apiFetch<{ clergy: ClergyMember[] }>("/api/admin/clergy"),
  });

  const commQuery = useQuery({
    queryKey: ["admin", "communities"],
    queryFn: () => apiFetch<{ communities: CommunityItem[] }>("/api/admin/communities"),
  });

  const resetClergy = () => {
    setEditClergy(null);
    setCName("");
    setCSlug("");
    setCRole("");
    setCCat(clergyFilter === "conselho" ? "presbitero" : "arcebispo");
    setCImage("/media/logo-theotokos-card.webp");
    setCSummary("");
    setCFactsText("");
    setCBioText("");
    setCVisible(true);
  };

  const startEditClergy = (item: ClergyMember) => {
    setEditClergy(item);
    setCName(item.name);
    setCSlug(item.slug);
    setCRole(item.role);
    setCCat(item.category);
    setCImage(item.image);
    setCSummary(item.summary);
    setCFactsText(item.facts.map((f) => `${f.label}: ${f.value}`).join("\n"));
    setCBioText(item.sections.flatMap((s) => s.body).join("\n\n"));
    setCVisible(item.visible);
  };

  const saveClergy = async (e: FormEvent) => {
    e.preventDefault();
    const facts = cFactsText
      .split("\n")
      .map((line) => {
        const [label, ...rest] = line.split(":");
        return label && rest.length ? { label: label.trim(), value: rest.join(":").trim() } : null;
      })
      .filter(Boolean);
    const bodyParas = cBioText
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);
    const sections = bodyParas.length
      ? [{ title: editClergy?.sections[0]?.title || "Perfil", body: bodyParas }]
      : [];

    const payload = {
      name: cName,
      slug: cSlug || undefined,
      role: cRole,
      category: cCat,
      image: cImage,
      summary: cSummary,
      facts,
      sections,
      visible: cVisible,
    };
    try {
      if (editClergy) {
        await apiFetch(`/api/admin/clergy/${editClergy.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Perfil atualizado!");
      } else {
        await apiFetch("/api/admin/clergy", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Membro do clero adicionado!");
      }
      resetClergy();
      await queryClient.invalidateQueries({ queryKey: ["admin", "clergy"] });
      await refreshSite();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteClergy = async (item: ClergyMember) => {
    if (!window.confirm(`Excluir "${item.name}"?`)) return;
    await apiFetch(`/api/admin/clergy/${item.id}`, { method: "DELETE" });
    toast.success("Perfil excluído.");
    if (editClergy?.id === item.id) resetClergy();
    await queryClient.invalidateQueries({ queryKey: ["admin", "clergy"] });
    await refreshSite();
  };

  const resetComm = () => {
    setEditComm(null);
    setMName("");
    setMSlug("");
    setMCity("");
    setMState("");
    setMStateName("");
    setMAddress("");
    setMPhone("");
    setMWhatsapp("");
    setMClergy("");
    setMSchedule("");
    setMSummary("");
    setMVisible(true);
  };

  const startEditComm = (item: CommunityItem) => {
    setEditComm(item);
    setMName(item.name);
    setMSlug(item.slug);
    setMCity(item.city);
    setMState(item.state);
    setMStateName(item.stateName);
    setMAddress(item.address);
    setMPhone(item.phone);
    setMWhatsapp(item.whatsapp);
    setMClergy(item.clergy);
    setMSchedule(item.scheduleNote);
    setMSummary(item.summary);
    setMVisible(item.visible);
  };

  const saveComm = async (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: mName,
      slug: mSlug || undefined,
      city: mCity,
      state: mState,
      stateName: mStateName || mState,
      address: mAddress,
      mapsQuery: mAddress,
      phone: mPhone,
      whatsapp: mWhatsapp,
      clergy: mClergy,
      scheduleNote: mSchedule,
      summary: mSummary,
      visible: mVisible,
    };
    try {
      if (editComm) {
        await apiFetch(`/api/admin/communities/${editComm.id}`, { method: "PUT", body: JSON.stringify(payload) });
        toast.success("Comunidade atualizada!");
      } else {
        await apiFetch("/api/admin/communities", { method: "POST", body: JSON.stringify(payload) });
        toast.success("Comunidade criada!");
      }
      resetComm();
      await queryClient.invalidateQueries({ queryKey: ["admin", "communities"] });
      await refreshSite();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const deleteComm = async (item: CommunityItem) => {
    if (!window.confirm(`Excluir "${item.name}"?`)) return;
    await apiFetch(`/api/admin/communities/${item.id}`, { method: "DELETE" });
    toast.success("Comunidade excluída.");
    if (editComm?.id === item.id) resetComm();
    await queryClient.invalidateQueries({ queryKey: ["admin", "communities"] });
    await refreshSite();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-slate-900">Diretoria, Conselho & Comunidades</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cadastre qualquer membro da <strong>Diretoria Executiva</strong> (exibido em <code>/arcebispos</code>), do{" "}
          <strong>Conselho / Clero</strong> (<code>/clero</code>) e todas as comunidades, mosteiros e paróquias.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("clergy")}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              tab === "clergy" ? "bg-burgundy text-gold-soft" : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Diretoria & Conselho ({clergyQuery.data?.clergy.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab("communities")}
            className={`rounded-xl px-4 py-2 text-xs font-bold ${
              tab === "communities" ? "bg-burgundy text-gold-soft" : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            Comunidades & Paróquias ({commQuery.data?.communities.length ?? 0})
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/admin/paginas?path=/arcebispos"
            className="rounded-xl border border-burgundy/25 bg-white px-3.5 py-2 text-xs font-bold text-burgundy hover:bg-burgundy/5"
          >
            Textos & Destaques de /arcebispos →
          </Link>
          <Link
            to="/admin/paginas?path=/clero"
            className="rounded-xl border border-burgundy/25 bg-white px-3.5 py-2 text-xs font-bold text-burgundy hover:bg-burgundy/5"
          >
            Textos & Destaques de /clero →
          </Link>
        </div>
      </div>

      {tab === "clergy" ? (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
              {[
                { id: "all", label: "Todos" },
                { id: "diretoria", label: "Diretoria Executiva (/arcebispos)" },
                { id: "conselho", label: "Conselho / Clero (/clero)" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setClergyFilter(f.id as "all" | "diretoria" | "conselho")}
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    clergyFilter === f.id
                      ? "bg-burgundy/10 text-burgundy"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            {(clergyQuery.data?.clergy || [])
              .filter((item) => {
                if (clergyFilter === "diretoria") return item.category === "arcebispo";
                if (clergyFilter === "conselho") return item.category !== "arcebispo";
                return true;
              })
              .map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <img src={item.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {item.name} {!item.visible ? <span className="text-[11px] text-amber-600">(oculto)</span> : null}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {item.role || "Sem cargo"} · {CAT_LABEL_MAP[item.category] || item.category}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      onClick={() => startEditClergy(item)}
                      className="rounded-lg border border-slate-200 p-2 text-blue-700 hover:bg-blue-50"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteClergy(item)}
                      className="rounded-lg border border-slate-200 p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
          </div>

          <form onSubmit={saveClergy} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold">
                {editClergy ? `Editando: ${editClergy.name}` : "Novo Membro (Diretoria / Conselho)"}
              </h2>
              {editClergy ? (
                <button type="button" onClick={resetClergy} className="text-xs font-bold text-slate-500">
                  Cancelar
                </button>
              ) : null}
            </div>
            <input required value={cName} onChange={(e) => setCName(e.target.value)} placeholder="Nome completo *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input value={cRole} onChange={(e) => setCRole(e.target.value)} placeholder="Cargo (ex.: Presidente, Diretor, Tesoureiro)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <select value={cCat} onChange={(e) => setCCat(e.target.value as ClergyCategory)} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                {CLERGY_CATS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <ImageUploadField label="Foto de Perfil" value={cImage} onChange={setCImage} />
            <textarea rows={2} value={cSummary} onChange={(e) => setCSummary(e.target.value)} placeholder="Resumo curto / apresentação" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea rows={3} value={cFactsText} onChange={(e) => setCFactsText(e.target.value)} placeholder={"Dados opcionais (1 por linha, ex:)\nCargo: Presidente\nMandato: 2026–2030"} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs" />
            <textarea rows={4} value={cBioText} onChange={(e) => setCBioText(e.target.value)} placeholder="Biografia / Parágrafos (opcional, separe com linha em branco)" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={cVisible} onChange={(e) => setCVisible(e.target.checked)} /> Visível no portal
            </label>
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft">
              {editClergy ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editClergy ? "Salvar Perfil" : "Cadastrar Membro"}
            </button>
          </form>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {(commQuery.data?.communities || []).map((item) => (
              <div key={item.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">{item.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {item.city}/{item.state} · {item.clergy || "Sem sacerdote informado"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <button
                    type="button"
                    onClick={() => startEditComm(item)}
                    className="rounded-lg border border-slate-200 p-2 text-blue-700 hover:bg-blue-50"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteComm(item)}
                    className="rounded-lg border border-slate-200 p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={saveComm} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold">{editComm ? `Editando: ${editComm.name}` : "Nova Comunidade / Paróquia"}</h2>
              {editComm ? (
                <button type="button" onClick={resetComm} className="text-xs font-bold text-slate-500">
                  Cancelar
                </button>
              ) : null}
            </div>
            <input required value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Nome da comunidade / paróquia *" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-3 gap-2">
              <input value={mCity} onChange={(e) => setMCity(e.target.value)} placeholder="Cidade" className="col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input value={mState} onChange={(e) => setMState(e.target.value)} placeholder="UF (ex: SP)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <input value={mAddress} onChange={(e) => setMAddress(e.target.value)} placeholder="Endereço completo" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <input value={mPhone} onChange={(e) => setMPhone(e.target.value)} placeholder="Telefone" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
              <input value={mWhatsapp} onChange={(e) => setMWhatsapp(e.target.value)} placeholder="WhatsApp (55...)" className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <input value={mClergy} onChange={(e) => setMClergy(e.target.value)} placeholder="Sacerdote / Celebrante" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input value={mSchedule} onChange={(e) => setMSchedule(e.target.value)} placeholder="Horários das celebrações" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <textarea rows={2} value={mSummary} onChange={(e) => setMSummary(e.target.value)} placeholder="Resumo da comunidade" className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <input type="checkbox" checked={mVisible} onChange={(e) => setMVisible(e.target.checked)} /> Visível no portal
            </label>
            <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-xl bg-burgundy py-2.5 text-sm font-bold text-gold-soft">
              {editComm ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editComm ? "Salvar Comunidade" : "Cadastrar Comunidade"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
