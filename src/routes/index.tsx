import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArrowDownRight, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, Pencil, Sparkles, Trash2, Wand2, LayoutDashboard, List, Target, BookOpen, Rocket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Methods } from "@/components/Methods";
import { NavMenu } from "@/components/NavMenu";
import { Projects } from "@/components/Projects";
import { HealthDetails } from "@/components/HealthDetails";
import { SplitDetails } from "@/components/SplitDetails";
import { MetricDetails } from "@/components/MetricDetails";
import { MonthPicker } from "@/components/MonthPicker";
import { RuleDetails } from "@/components/RuleDetails";
import { InstallButton } from "@/components/InstallButton";
import { AppMenu } from "@/components/AppMenu";
import { brl, CATEGORIES, healthScore, MONTHS, monthKey, parseQuick, PAYMENTS, summarize, useFinance, type SyncState, type Tx, type TxType } from "@/lib/finance";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Fluxo — Finanças Pessoais" },
      { name: "description", content: "Painel financeiro com nota de saúde, metas por categoria e lançamento por frase." },
      { property: "og:title", content: "Fluxo — Finanças Pessoais" },
      { property: "og:description", content: "Painel financeiro com nota de saúde, metas por categoria e lançamento por frase." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const TYPE_LABEL: Record<TxType, string> = { ganho: "Ganho", fixa: "Despesa fixa", variavel: "Despesa variável" };
const STATE_LABEL: Record<SyncState, string> = { loading: "sincronizando", synced: "online", offline: "offline" };
const NAV_ITEMS = [
  { key: "painel", label: "Painel", icon: LayoutDashboard },
  { key: "lancamentos", label: "Lançamentos", icon: List },
  { key: "metas", label: "Metas", icon: Target },
  { key: "projetos", label: "Projetos", icon: Rocket },
  { key: "metodos", label: "Métodos", icon: BookOpen },
] as const;

const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];

function Index() {
  const { txs, goals, setGoals, add, update, remove, sync, reload, pendingCount } = useFinance();
  const [month, setMonth] = useState("2026-11");
  const [tab, setTab] = useState<"painel" | "lancamentos" | "metas" | "projetos" | "metodos">("painel");
  const s = useMemo(() => summarize(txs, month), [txs, month]);
  const score = healthScore(s, goals);
  const [y, m] = month.split("-").map(Number) as [number, number];
  const shift = (d: number) => {
    const dt = new Date(y, m - 1 + d, 1);
    setMonth(`${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`);
  };

  const trend = Array.from({ length: 6 }, (_, i) => {
    const dt = new Date(y, m - 6 + i, 1);
    const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    const ss = summarize(txs, k);
    return { name: MONTHS[dt.getMonth()], entrada: ss.income, saida: ss.out };
  });
  const pie = Object.entries(s.byCategory).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));

  return (
    <div className="mx-auto min-h-screen max-w-6xl px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] font-sans md:py-8">
      <header className="mb-5 grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 md:mb-8 md:flex md:justify-between">
        <div className="min-w-0">
          <h1 className="text-3xl font-extrabold md:text-4xl">
            <button
              type="button"
              onClick={() => void reload()}
              disabled={sync === "loading"}
              aria-label={`fluxo, ${STATE_LABEL[sync]}. Sincronizar agora`}
              title={`fluxo — ${STATE_LABEL[sync]} · clique para sincronizar`}
              className="-ml-1.5 inline-flex items-center gap-1.5 rounded-xl px-1.5 py-0.5 transition-colors hover:bg-secondary/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-70"
            >
              fluxo<span
                aria-hidden
                className={`transition-colors duration-300 ${sync === "loading" ? "animate-pulse text-yellow-400" : sync === "synced" ? "text-success" : "text-destructive"}`}
              >.</span>
              {pendingCount > 0 && (
                <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-xs font-bold text-muted-foreground">{pendingCount}</span>
              )}
            </button>
          </h1>
        </div>
        <div className="flex shrink-0 items-center gap-0 rounded-full bg-card p-1 md:gap-2">
          <Button variant="ghost" size="icon" aria-label="Mês anterior" onClick={() => shift(-1)} className="size-11 rounded-full hover:bg-secondary hover:text-foreground"><ChevronLeft className="size-4" /></Button>
          <MonthPicker month={month} txs={txs} onChange={setMonth} />
          <Button variant="ghost" size="icon" aria-label="Próximo mês" onClick={() => shift(1)} className="size-11 rounded-full hover:bg-secondary hover:text-foreground"><ChevronRight className="size-4" /></Button>
        </div>
        <AppMenu />
      </header>

      <InstallButton />

      <QuickAdd onAdd={(t) => { add(t); setMonth(monthKey(t.date)); }} />

      <NavMenu items={NAV_ITEMS} tab={tab} onSelect={setTab} />

      {tab === "painel" && (
        <div className="mt-5 grid min-w-0 gap-3 md:mt-0 md:gap-4 md:grid-cols-3">
          <HealthDetails txs={txs} goals={goals} month={month} score={score} insight={insight(s, goals)} />
          <MetricDetails metric="income" txs={txs} month={month} value={s.income} icon={<ArrowUpRight className="size-4 text-success" />} />
          <MetricDetails metric="out" txs={txs} month={month} value={s.out} icon={<ArrowDownRight className="size-4 text-destructive" />} sub={`Fixas ${brl(s.fixed)} · Variáveis ${brl(s.variable)}`} />
          <MetricDetails metric="balance" className="md:col-span-2" txs={txs} month={month} value={s.balance} tone={s.balance >= 0 ? "text-success" : "text-destructive"} sub={s.income ? `Taxa de poupança ${(s.savingsRate * 100).toFixed(1)}%` : "Sem entradas no mês"} />
          <div className="grid min-w-0 gap-3 md:col-span-3 md:grid-cols-3 md:gap-4">
            <SplitDetails kind="essential" txs={txs} month={month} summary={s} />
            <SplitDetails kind="type" txs={txs} month={month} summary={s} />
            <SplitDetails kind="payment" txs={txs} month={month} summary={s} />
          </div>
          <RuleDetails txs={txs} month={month} summary={s} />

          <div className="min-w-0 rounded-3xl bg-card p-4 md:p-6 md:col-span-2">
            <p className="mb-4 text-sm font-semibold text-muted-foreground">Últimos 6 meses</p>
            <div className="h-56">
              <ResponsiveContainer>
                <BarChart data={trend}>
                  <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v: number) => brl(v)} contentStyle={{ background: "var(--popover)", border: "none", borderRadius: 12 }} cursor={{ fill: "var(--secondary)" }} />
                  <Bar dataKey="entrada" name="Entradas" fill="var(--chart-1)" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="saida" name="Saídas" fill="var(--chart-2)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="min-w-0 rounded-3xl bg-card p-4 md:p-6">
            <p className="mb-2 text-sm font-semibold text-muted-foreground">Para onde foi</p>
            {pie.length ? (
              <>
                <div className="h-40">
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={pie} dataKey="value" innerRadius={40} outerRadius={70} paddingAngle={2} stroke="none">
                        {pie.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => brl(v)} contentStyle={{ background: "var(--popover)", border: "none", borderRadius: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-1 text-xs">
                  {pie.slice(0, 5).map((p, i) => (
                    <li key={p.name} className="flex justify-between gap-2"><span className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} /><span className="truncate">{p.name}</span></span><span className="font-mono">{brl(p.value)}</span></li>
                  ))}
                </ul>
              </>
            ) : <p className="text-sm text-muted-foreground">Nenhum gasto neste mês.</p>}
          </div>
        </div>
      )}

      {tab === "lancamentos" && <TxList list={s.list} onRemove={remove} onUpdate={update} onAdd={add} month={month} />}

      {tab === "metodos" && <Methods s={s} />}

      {tab === "projetos" && <Projects />}

      {tab === "metas" && (
        <div className="mt-5 grid gap-3 md:mt-0 md:grid-cols-2">
          {[...CATEGORIES.fixa, ...CATEGORIES.variavel].map((c) => {
            const spent = s.byCategory[c] ?? 0;
            const goal = goals[c] ?? 0;
            const pct = goal ? Math.min(100, (spent / goal) * 100) : spent ? 100 : 0;
            const over = spent > goal;
            return (
              <div key={c} className="min-w-0 rounded-2xl bg-card p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <span className="min-w-0 truncate font-semibold">{c}</span>
                  <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">meta
                    <input type="number" aria-label={`Meta ${c}`} value={goal} onChange={(e) => setGoals({ ...goals, [c]: Number(e.target.value) })} className="min-h-11 w-20 rounded-md bg-secondary px-2 py-1 text-right font-mono text-foreground" />
                  </label>
                </div>
                <div className="mt-3 h-2 rounded-full bg-secondary"><div className={`h-2 rounded-full ${over ? "bg-destructive" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div>
                <p className={`mt-2 font-mono text-xs ${over ? "text-destructive" : "text-muted-foreground"}`}>{brl(spent)} de {brl(goal)}{over ? ` · ${brl(spent - goal)} acima` : ` · resta ${brl(goal - spent)}`}</p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function insight(s: ReturnType<typeof summarize>, goals: Record<string, number>) {
  if (!s.list.length) return "Nenhum lançamento neste mês ainda. Use a frase mágica acima para começar.";
  const over = Object.entries(s.byCategory).filter(([c, v]) => v > (goals[c] ?? Infinity)).sort((a, b) => b[1] - (goals[b[0]] ?? 0) - (a[1] - (goals[a[0]] ?? 0)));
  if (s.balance < 0) return `Atenção: você gastou ${brl(-s.balance)} a mais do que entrou.${over[0] ? ` O maior estouro é em ${over[0][0]}.` : ""}`;
  if (over[0]) return `Mês positivo, mas ${over[0][0]} passou da meta em ${brl(over[0][1] - (goals[over[0][0]] ?? 0))}.`;
  return `Ótimo! Você guardou ${(s.savingsRate * 100).toFixed(0)}% da renda e respeitou todas as metas.`;
}

function QuickAdd({ onAdd }: { onAdd: (t: Omit<Tx, "id">) => void }) {
  const [text, setText] = useState("");
  const today = new Date().toISOString().slice(0, 10);
  const preview = text.trim() ? parseQuick(text, today) : null;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (preview) { onAdd(preview); setText(""); } }}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-full border border-border bg-card py-1 pl-4 pr-1">
        <Wand2 className="size-4 shrink-0 text-primary" />
        <input id="quick-add" value={text} onChange={(e) => setText(e.target.value)} placeholder='Ex.: ifood 42,50 no crédito' aria-label="Lançamento rápido" className="h-9 min-w-0 w-full bg-transparent text-base outline-hidden placeholder:text-muted-foreground md:text-sm" />
        <Button size="icon" disabled={!preview} aria-label="Lançar" className="size-9 shrink-0 rounded-full"><ArrowUp className="size-4" /></Button>
      </div>
      {preview && (
        <p className="mt-2 flex flex-wrap items-center gap-1.5 px-4 text-xs text-muted-foreground">
          <Sparkles className="size-3 text-accent" />
          <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-foreground">{brl(preview.amount)}</span>
          <span className="rounded-full bg-secondary px-2 py-0.5">{TYPE_LABEL[preview.type]}</span>
          <span className="rounded-full bg-secondary px-2 py-0.5">{preview.category}</span>
          <span className="rounded-full bg-secondary px-2 py-0.5">{preview.payment}</span>
        </p>
      )}
    </form>
  );
}

function TxList({ list, onRemove, onUpdate, onAdd, month }: { list: Tx[]; onRemove: (id: string) => void; onUpdate: (t: Tx) => void; onAdd: (t: Omit<Tx, "id">) => void; month: string }) {
  const [form, setForm] = useState({ date: `${month}-01`, type: "variavel" as TxType, category: CATEGORIES.variavel[0] ?? "Outros", description: "", amount: "", payment: "Pix", essential: true });
  const sorted = [...list].sort((a, b) => b.date.localeCompare(a.date));
  const field = "min-h-11 min-w-0 w-full rounded-lg bg-secondary px-3 py-2 text-base md:text-sm";
  const [editing, setEditing] = useState<Tx | null>(null);
  return (
    <div className="mt-5 space-y-4 md:mt-0">
      <form className="grid grid-cols-2 gap-3 rounded-3xl bg-card p-4 lg:grid-cols-7" onSubmit={(e) => {
        e.preventDefault();
        const amount = parseFloat(form.amount.replace(",", "."));
        if (!amount || !form.description) return;
        onAdd({ ...form, amount, essential: form.type === "ganho" ? null : form.essential });
        setForm({ ...form, description: "", amount: "" });
      }}>
        <input type="date" aria-label="Data" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} className={`${field} col-span-2 sm:col-span-1`} />
        <select aria-label="Tipo" value={form.type} onChange={(e) => { const t = e.target.value as TxType; setForm({ ...form, type: t, category: CATEGORIES[t][0] ?? "Outros" }); }} className={`${field} col-span-2 sm:col-span-1`}>
          {(Object.keys(TYPE_LABEL) as TxType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
        </select>
        <select aria-label="Categoria" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={`${field} col-span-2 lg:col-span-1`}>
          {CATEGORIES[form.type].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input aria-label="Descrição" placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={`${field} col-span-2 lg:col-span-1`} />
        <input aria-label="Valor" placeholder="Valor" inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={field} />
        <select aria-label="Forma de pagamento" value={form.payment} onChange={(e) => setForm({ ...form, payment: e.target.value })} className={field}>
          {PAYMENTS.map((p) => <option key={p}>{p}</option>)}
        </select>
        <Button className="col-span-2 h-11 rounded-lg px-3 text-sm font-bold lg:col-span-1">Adicionar</Button>
      </form>
      <div className="divide-y divide-border rounded-3xl bg-card">
        {sorted.length === 0 && <p className="p-6 text-sm text-muted-foreground">Nenhum lançamento neste mês.</p>}
        {sorted.map((t) => (
          <div key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-3 md:gap-3 md:px-5">
            <div className="min-w-0">
              <p className="truncate font-semibold">{t.description}</p>
              <p className="truncate text-xs text-muted-foreground">{t.date.split("-").reverse().join("/")} · {t.category} · {t.payment}{t.essential === false ? " · não essencial" : ""}</p>
            </div>
            <div className="flex items-center gap-1 md:gap-2">
              <span className={`mr-1 whitespace-nowrap font-mono text-xs md:text-base ${t.type === "ganho" ? "text-success" : ""}`}>{t.type === "ganho" ? "+" : "−"}{brl(t.amount)}</span>
              <Button variant="ghost" size="icon" aria-label={`Editar ${t.description}`} onClick={() => setEditing(t)} className="size-11 text-muted-foreground hover:text-foreground"><Pencil className="size-4" /></Button>
              <Button variant="ghost" size="icon" aria-label={`Excluir ${t.description}`} onClick={() => onRemove(t.id)} className="size-11 text-muted-foreground hover:text-destructive"><Trash2 className="size-4" /></Button>
            </div>
          </div>
        ))}
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="rounded-3xl sm:max-w-md">
          <DialogHeader><DialogTitle>Editar lançamento</DialogTitle></DialogHeader>
          {editing && <EditTx tx={editing} field={field} onSave={(t) => { onUpdate(t); setEditing(null); }} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditTx({ tx, field, onSave }: { tx: Tx; field: string; onSave: (t: Tx) => void }) {
  const [f, setF] = useState({ ...tx, amount: String(tx.amount).replace(".", ",") });
  const cats = CATEGORIES[f.type].includes(f.category) ? CATEGORIES[f.type] : [f.category, ...CATEGORIES[f.type]];
  const pays = PAYMENTS.includes(f.payment) ? PAYMENTS : [f.payment, ...PAYMENTS];
  return (
    <form className="grid gap-3" onSubmit={(e) => {
      e.preventDefault();
      const amount = parseFloat(f.amount.replace(/\./g, "").replace(",", "."));
      if (!amount || !f.description.trim()) return;
      onSave({ ...f, amount, description: f.description.trim(), essential: f.type === "ganho" ? null : f.essential ?? true });
    }}>
      <input type="date" aria-label="Data" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} className={field} required />
      <select aria-label="Tipo" value={f.type} onChange={(e) => { const t = e.target.value as TxType; setF({ ...f, type: t, category: CATEGORIES[t][0] ?? "Outros" }); }} className={field}>
        {(Object.keys(TYPE_LABEL) as TxType[]).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
      </select>
      <select aria-label="Categoria" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} className={field}>
        {cats.map((c) => <option key={c}>{c}</option>)}
      </select>
      <input aria-label="Descrição" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} className={field} />
      <input aria-label="Valor" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} className={field} />
      <select aria-label="Forma de pagamento" value={f.payment} onChange={(e) => setF({ ...f, payment: e.target.value })} className={field}>
        {pays.map((p) => <option key={p}>{p}</option>)}
      </select>
      {f.type !== "ganho" && (
        <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={f.essential !== false} onChange={(e) => setF({ ...f, essential: e.target.checked })} className="size-5" />Essencial</label>
      )}
      <Button className="h-11 rounded-lg font-bold">Salvar na planilha</Button>
    </form>
  );
}
