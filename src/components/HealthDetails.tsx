import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { brl, type Tx } from "@/lib/finance";
import { healthHistory } from "@/lib/health-history";

export function HealthDetails({ txs, goals, month, score, insight }: {
  txs: Tx[]; goals: Record<string, number>; month: string; score: number; insight: string;
}) {
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const [selected, setSelected] = useState<string | null>(month);
  const history = useMemo(() => healthHistory(txs, goals, year), [txs, goals, year]);
  const current = history.months.find((item) => item.key === selected);
  const summary = current?.summary ?? history.annual.summary;
  const periodGoals = current ? goals : history.annual.goals;
  const periodScore = current ? current.score : history.annual.score;
  const categories = Object.entries(periodGoals).filter(([, goal]) => goal > 0);
  const within = categories.filter(([category, goal]) => (summary.byCategory[category] ?? 0) <= goal).length;
  const period = current ? `${current.label} ${year}` : `Ano ${year}`;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button aria-label="Ver detalhes da nota de saúde financeira" onClick={() => { setYear(Number(month.slice(0, 4))); setSelected(month); }} className="block h-auto min-w-0 whitespace-normal rounded-3xl bg-primary p-6 text-left text-primary-foreground md:row-span-2">
          <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm font-semibold"><span className="opacity-70">Nota de saúde financeira</span><ChevronRight aria-hidden="true" /></span>
          <span className="mt-2 block font-mono text-7xl font-medium">{score}</span>
          <span className="mt-3 block h-2 rounded-full bg-primary-foreground/15"><span className="block h-2 rounded-full bg-primary-foreground" style={{ width: `${score}%` }} /></span>
          <span className="mt-6 block text-sm font-normal leading-relaxed">{insight}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-6">
        <DialogHeader className="pr-7 text-left">
          <DialogTitle className="leading-snug tracking-normal">Saúde financeira</DialogTitle>
          <DialogDescription>Combina taxa de poupança, metas respeitadas e peso dos gastos não essenciais.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button variant="ghost" size="icon" className="size-11" aria-label="Ano anterior" onClick={() => { setYear(year - 1); setSelected(null); }}><ChevronLeft /></Button>
          <span className="text-center font-mono font-semibold">{year}</span>
          <Button variant="ghost" size="icon" className="size-11" aria-label="Próximo ano" onClick={() => { setYear(year + 1); setSelected(null); }}><ChevronRight /></Button>
        </div>
        <Button variant={current ? "secondary" : "default"} aria-pressed={!current} className="h-11 justify-between" onClick={() => setSelected(null)}><span>Visão do ano</span><span className="font-mono">{history.annual.score ?? "—"}<span className="text-xs opacity-70"> / 100</span></span></Button>
        <div aria-label="Meses do ano" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {history.months.map((item) => (
            <Button key={item.key} variant={selected === item.key ? "default" : "secondary"} aria-label={`Ver ${item.label} ${year}`} aria-pressed={selected === item.key} className="h-16 min-w-0 flex-col gap-1 px-2" onClick={() => setSelected(item.key)}>
              <span className="text-xs">{item.label}</span><span className="font-mono">{item.score ?? "—"}</span>
            </Button>
          ))}
        </div>

        <section aria-label={`Detalhes de ${period}`} className="min-w-0 border-t border-border pt-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="text-lg font-bold">{period}</h2>
            <p className="font-mono text-3xl text-primary">{periodScore ?? "—"}<span className="text-sm text-muted-foreground"> / 100</span></p>
          </div>
          {!summary.list.length ? <p className="mt-4 text-sm text-muted-foreground">Nenhum lançamento neste período.</p> : <>
            <dl className="mt-4 grid gap-3 sm:grid-cols-3">
              {[{ label: "Entradas", value: summary.income }, { label: "Saídas", value: summary.out }, { label: "Sobra", value: summary.balance }].map((item) => <div key={item.label} className="min-w-0"><dt className="text-xs text-muted-foreground">{item.label}</dt><dd className="mt-1 break-words font-mono text-sm">{brl(item.value)}</dd></div>)}
            </dl>
            <dl className="mt-5 space-y-3 text-sm">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Taxa de poupança</dt><dd className="font-mono">{(summary.savingsRate * 100).toFixed(1)}%</dd></div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Metas respeitadas</dt><dd className="font-mono">{within} / {categories.length}</dd></div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Gastos não essenciais</dt><dd className="font-mono">{(summary.out ? summary.nonEssential / summary.out * 100 : 0).toFixed(1)}%</dd></div>
            </dl>
            <p className="mt-2 text-xs text-muted-foreground">Não essenciais: {brl(summary.nonEssential)} das saídas.</p>
            <h3 className="mt-5 text-sm font-semibold">Metas por categoria</h3>
            {!current && <p className="mt-1 text-xs text-muted-foreground">Metas anuais = metas mensais × 12. Valores acumulados de janeiro a dezembro.</p>}
            <ul className="mt-2 divide-y divide-border">
              {categories.map(([category, goal]) => {
                const spent = summary.byCategory[category] ?? 0;
                return <li key={category} className="py-2 text-xs"><p className="font-semibold">{category}</p><p className={`mt-1 break-words font-mono ${spent > goal ? "text-destructive" : "text-muted-foreground"}`}>{brl(spent)} / {brl(goal)}{spent > goal ? " · acima da meta" : ""}</p></li>;
              })}
            </ul>
          </>}
        </section>
      </DialogContent>
    </Dialog>
  );
}