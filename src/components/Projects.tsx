import { useEffect, useMemo, useState } from "react";
import { CalendarClock, Pencil, Plus, PiggyBank, RefreshCw, Trash2, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { brl } from "@/lib/finance";
import { getSheetId } from "@/lib/sheet-config";
import { deleteProject, listProjects, saveProject } from "@/lib/projects.functions";

type Project = { row: number; id: string; name: string; category: string; target: number; saved: number; deadline: string; status: string; priority: string; notes: string };
const STATUS = ["Planejado", "Em Andamento", "Pausado", "Concluído"];
const PRIORITY = ["Alta", "Média", "Baixa"];
const PRI_ORDER: Record<string, number> = { Alta: 0, "Média": 1, Baixa: 2 };

export function projectStats(p: Pick<Project, "target" | "saved" | "deadline">, today = new Date()) {
  const remaining = Math.max(0, p.target - p.saved);
  const pct = p.target > 0 ? Math.min(1, p.saved / p.target) : 0;
  const [y, m] = p.deadline.split("-").map(Number);
  const months = y && m ? Math.max(1, (y - today.getFullYear()) * 12 + (m - 1 - today.getMonth())) : null;
  const overdue = !!(y && m && p.deadline < today.toISOString().slice(0, 10) && remaining > 0);
  return { remaining, pct, months, monthly: months ? remaining / months : remaining, overdue };
}

const fmtDate = (iso: string) => { const [y, m, d] = iso.split("-"); return y && m && d ? `${d}/${m}/${y}` : "Sem prazo"; };

function Ring({ pct }: { pct: number }) {
  const r = 26, c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 64 64" className="size-16 shrink-0 -rotate-90">
      <circle cx="32" cy="32" r={r} fill="none" stroke="var(--secondary)" strokeWidth="7" />
      <circle cx="32" cy="32" r={r} fill="none" stroke={pct >= 1 ? "var(--success)" : "var(--primary)"} strokeWidth="7" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      <text x="32" y="36" textAnchor="middle" className="rotate-90 fill-foreground font-mono text-[13px] font-bold" style={{ transformOrigin: "32px 32px" }}>{Math.round(pct * 100)}%</text>
    </svg>
  );
}

export function Projects() {
  const [data, setData] = useState<{ projects: Project[]; freeRows: { row: number; id: string }[] }>({ projects: [], freeRows: [] });
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [filter, setFilter] = useState("Todos");
  const [edit, setEdit] = useState<Project | null>(null);
  const [deposit, setDeposit] = useState<Project | null>(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setState("loading");
    try { const r = await listProjects({ data: { sheet: getSheetId() } }); if (r.error) { setState("error"); return; } setData(r); setState("ok"); }
    catch { setState("error"); }
  };
  useEffect(() => { void load(); }, []);

  const persist = async (p: Project) => {
    setBusy(true);
    try {
      const { id: _id, ...rest } = p;
      await saveProject({ data: { ...rest, sheet: getSheetId() } });
      setEdit(null); setDeposit(null);
      await load();
    } catch { setState("error"); } finally { setBusy(false); }
  };
  const remove = async (p: Project) => {
    if (!confirm(`Excluir o projeto "${p.name}" da planilha?`)) return;
    setBusy(true);
    try { await deleteProject({ data: { row: p.row, sheet: getSheetId() } }); setEdit(null); await load(); } catch { setState("error"); } finally { setBusy(false); }
  };
  const openNew = () => {
    const free = data.freeRows[0];
    if (!free) { alert("Não há linhas livres na aba Metas_Projetos. Adicione um novo ID na planilha."); return; }
    setEdit({ row: free.row, id: free.id, name: "", category: "", target: 0, saved: 0, deadline: "", status: "Planejado", priority: "Média", notes: "" });
  };

  const list = useMemo(() => data.projects
    .filter((p) => filter === "Todos" || p.status === filter)
    .sort((a, b) => (PRI_ORDER[a.priority] ?? 3) - (PRI_ORDER[b.priority] ?? 3) || a.deadline.localeCompare(b.deadline)), [data, filter]);

  const active = data.projects.filter((p) => p.status !== "Concluído");
  const totalTarget = data.projects.reduce((a, p) => a + p.target, 0);
  const totalSaved = data.projects.reduce((a, p) => a + p.saved, 0);
  const monthlyNeed = active.reduce((a, p) => a + projectStats(p).monthly, 0);
  const next = [...active].filter((p) => p.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline))[0];

  return (
    <div className="mt-5 space-y-4 md:mt-0">
      <section className="rounded-3xl bg-card p-5 md:p-7">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-muted-foreground">Carteira de projetos</p>
            <p className="mt-1 font-mono text-3xl font-bold md:text-4xl">{brl(totalSaved)}<span className="text-base text-muted-foreground"> / {brl(totalTarget)}</span></p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="icon" aria-label="Atualizar projetos" onClick={() => void load()} className="size-11 rounded-full"><RefreshCw className={`size-4 ${state === "loading" ? "animate-spin" : ""}`} /></Button>
            <Button onClick={openNew} className="h-11 rounded-full"><Plus className="size-4" /> Novo</Button>
          </div>
        </div>
        <div className="mt-4 h-3 overflow-hidden rounded-full bg-secondary">
          <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${totalTarget ? Math.min(100, (totalSaved / totalTarget) * 100) : 0}%` }} />
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          <Kpi icon={<TrendingUp className="size-4 text-primary" />} label="Concluído" value={`${totalTarget ? Math.round((totalSaved / totalTarget) * 100) : 0}%`} />
          <Kpi icon={<PiggyBank className="size-4 text-accent" />} label="Aporte mensal necessário" value={brl(monthlyNeed)} />
          <Kpi label="Projetos ativos" value={String(active.length)} />
          <Kpi icon={<CalendarClock className="size-4 text-chart-3" />} label="Próximo prazo" value={next ? `${next.name.slice(0, 18)} · ${fmtDate(next.deadline)}` : "—"} small />
        </div>
        {state === "error" && <p className="mt-3 text-sm text-destructive">Não foi possível falar com a planilha. Toque em atualizar para tentar de novo.</p>}
      </section>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {["Todos", ...STATUS].map((s) => (
          <Button key={s} variant="ghost" onClick={() => setFilter(s)} className={`h-10 shrink-0 rounded-full px-4 text-sm ${filter === s ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-card text-muted-foreground"}`}>{s}</Button>
        ))}
      </div>

      {state === "loading" && !data.projects.length ? <p className="text-sm text-muted-foreground">Carregando projetos da planilha…</p> : null}
      {state !== "loading" && !list.length ? <p className="rounded-2xl bg-card p-6 text-center text-sm text-muted-foreground">Nenhum projeto aqui. Crie um com “Novo”.</p> : null}

      <div className="grid gap-3 md:grid-cols-2">
        {list.map((p) => {
          const st = projectStats(p);
          return (
            <article key={p.id} className="min-w-0 rounded-3xl bg-card p-5">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
                <Ring pct={st.pct} />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wide">
                    <span className="font-mono text-muted-foreground">{p.id}</span>
                    {p.category && <span className="rounded-full bg-secondary px-2 py-0.5">{p.category}</span>}
                    <span className={`rounded-full px-2 py-0.5 ${p.priority === "Alta" ? "bg-destructive/15 text-destructive" : p.priority === "Baixa" ? "bg-secondary text-muted-foreground" : "bg-accent/15 text-accent"}`}>{p.priority || "—"}</span>
                  </div>
                  <h3 className="mt-1 truncate text-lg font-bold">{p.name}</h3>
                  <p className="text-sm text-muted-foreground">{p.status} · {fmtDate(p.deadline)}{st.overdue && <span className="text-destructive"> · atrasado</span>}</p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <div className="min-w-0"><dt className="text-xs text-muted-foreground">Guardado</dt><dd className="truncate font-mono font-semibold">{brl(p.saved)}</dd></div>
                <div className="min-w-0"><dt className="text-xs text-muted-foreground">Falta</dt><dd className="truncate font-mono font-semibold">{brl(st.remaining)}</dd></div>
                <div className="min-w-0"><dt className="text-xs text-muted-foreground">Por mês</dt><dd className="truncate font-mono font-semibold text-primary">{st.remaining ? brl(st.monthly) : "✓"}</dd></div>
              </dl>
              {p.notes && <p className="mt-3 line-clamp-2 text-xs text-muted-foreground">{p.notes}</p>}
              <div className="mt-4 flex gap-2">
                <Button variant="secondary" className="h-11 flex-1 rounded-full" onClick={() => setDeposit(p)} disabled={st.remaining === 0}><PiggyBank className="size-4" /> Aportar</Button>
                <Button variant="ghost" className="h-11 rounded-full" onClick={() => setEdit(p)} aria-label={`Editar ${p.name}`}><Pencil className="size-4" /> Editar</Button>
              </div>
            </article>
          );
        })}
      </div>

      {edit && <EditDialog p={edit} busy={busy} onClose={() => setEdit(null)} onSave={persist} onDelete={data.projects.some((x) => x.row === edit.row) ? () => void remove(edit) : null} />}
      {deposit && <DepositDialog p={deposit} busy={busy} onClose={() => setDeposit(null)} onSave={(v) => void persist({ ...deposit, saved: deposit.saved + v, status: deposit.saved + v >= deposit.target ? "Concluído" : deposit.status === "Planejado" ? "Em Andamento" : deposit.status })} />}
    </div>
  );
}

function Kpi({ icon, label, value, small }: { icon?: React.ReactNode; label: string; value: string; small?: boolean }) {
  return (
    <div className="min-w-0 rounded-2xl bg-secondary/60 p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">{icon}{label}</p>
      <p className={`mt-1 truncate font-mono font-bold ${small ? "text-sm" : "text-lg"}`}>{value}</p>
    </div>
  );
}

const field = "h-11 w-full rounded-xl border border-input bg-background px-3 text-sm";

function EditDialog({ p, busy, onClose, onSave, onDelete }: { p: Project; busy: boolean; onClose: () => void; onSave: (p: Project) => void; onDelete: (() => void) | null }) {
  const [f, setF] = useState(p);
  const set = <K extends keyof Project>(k: K, v: Project[K]) => setF((o) => ({ ...o, [k]: v }));
  const st = projectStats(f);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{onDelete ? "Editar projeto" : "Novo projeto"} <span className="font-mono text-sm text-muted-foreground">{p.id}</span></DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (f.name.trim()) onSave(f); }}>
          <label className="grid gap-1 text-sm">Projeto / objetivo<input required className={field} value={f.name} onChange={(e) => set("name", e.target.value)} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm">Categoria<input className={field} value={f.category} onChange={(e) => set("category", e.target.value)} placeholder="Viagem, Reserva…" /></label>
            <label className="grid gap-1 text-sm">Prazo<input type="date" className={field} value={f.deadline} onChange={(e) => set("deadline", e.target.value)} /></label>
            <label className="grid gap-1 text-sm">Valor alvo (R$)<input type="number" min="0" step="0.01" className={field} value={f.target || ""} onChange={(e) => set("target", Number(e.target.value) || 0)} /></label>
            <label className="grid gap-1 text-sm">Guardado (R$)<input type="number" min="0" step="0.01" className={field} value={f.saved || ""} onChange={(e) => set("saved", Number(e.target.value) || 0)} /></label>
            <label className="grid gap-1 text-sm">Status<select className={field} value={f.status} onChange={(e) => set("status", e.target.value)}>{[...new Set([...STATUS, f.status].filter(Boolean))].map((s) => <option key={s}>{s}</option>)}</select></label>
            <label className="grid gap-1 text-sm">Prioridade<select className={field} value={f.priority} onChange={(e) => set("priority", e.target.value)}>{[...new Set([...PRIORITY, f.priority].filter(Boolean))].map((s) => <option key={s}>{s}</option>)}</select></label>
          </div>
          <label className="grid gap-1 text-sm">Observações<textarea rows={3} className="w-full rounded-xl border border-input bg-background p-3 text-sm" value={f.notes} onChange={(e) => set("notes", e.target.value)} /></label>
          <p className="rounded-xl bg-secondary/60 p-3 text-sm">Falta <b className="font-mono">{brl(st.remaining)}</b> · {Math.round(st.pct * 100)}% concluído{st.months ? <> · aporte sugerido <b className="font-mono text-primary">{brl(st.monthly)}</b>/mês por {st.months} {st.months === 1 ? "mês" : "meses"}</> : null}</p>
          <DialogFooter className="gap-2 sm:justify-between">
            {onDelete ? <Button type="button" variant="ghost" className="h-11 text-destructive" onClick={onDelete} disabled={busy}><Trash2 className="size-4" /> Excluir</Button> : <span />}
            <Button type="submit" className="h-11 rounded-full" disabled={busy}>{busy ? "Salvando…" : "Salvar na planilha"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DepositDialog({ p, busy, onClose, onSave }: { p: Project; busy: boolean; onClose: () => void; onSave: (v: number) => void }) {
  const st = projectStats(p);
  const [v, setV] = useState(Math.round(st.monthly * 100) / 100);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>Aportar em {p.name}</DialogTitle></DialogHeader>
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (v > 0) onSave(v); }}>
          <label className="grid gap-1 text-sm">Valor do aporte (R$)<input autoFocus type="number" min="0.01" step="0.01" className={field} value={v || ""} onChange={(e) => setV(Number(e.target.value) || 0)} /></label>
          <p className="text-sm text-muted-foreground">Depois do aporte: {brl(p.saved + v)} de {brl(p.target)} ({p.target ? Math.min(100, Math.round(((p.saved + v) / p.target) * 100)) : 0}%)</p>
          <DialogFooter><Button type="submit" className="h-11 rounded-full" disabled={busy}>{busy ? "Salvando…" : "Confirmar aporte"}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
