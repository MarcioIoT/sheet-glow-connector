import { useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { brl, type Tx } from "@/lib/finance";
import { healthHistory } from "@/lib/health-history";

type Metric = "income" | "out" | "balance";
const LABELS: Record<Metric, string> = { income: "Entradas", out: "Saídas", balance: "Sobra" };

export function MetricDetails({ metric, txs, month, value, icon, sub, tone, className = "" }: {
  metric: Metric; txs: Tx[]; month: string; value: number;
  icon?: ReactNode; sub?: string; tone?: string; className?: string;
}) {
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const [selected, setSelected] = useState<string | null>(month);
  const history = useMemo(() => healthHistory(txs, {}, year), [txs, year]);
  const current = history.months.find((item) => item.key === selected);
  const summary = current?.summary ?? history.annual.summary;
  const label = LABELS[metric];
  const triggerLabel = metric === "balance" ? "Sobra do mês" : label;
  const period = current ? `${current.label} ${year}` : `Ano ${year}`;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" aria-label={`Ver detalhes de ${triggerLabel}`} onClick={() => { setYear(Number(month.slice(0, 4))); setSelected(month); }} className={`block h-auto min-w-0 whitespace-normal rounded-3xl bg-card p-4 text-left hover:bg-secondary hover:text-foreground md:p-6 ${className}`}>
          <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm font-semibold text-muted-foreground"><span className="flex min-w-0 items-center gap-2">{icon}{triggerLabel}</span><ChevronRight aria-hidden="true" /></span>
          <span className={`mt-2 block break-words font-mono text-xl font-normal md:text-2xl ${tone ?? ""}`}>{brl(value)}</span>
          {sub && <span className="mt-1 block text-xs font-normal text-muted-foreground">{sub}</span>}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-6">
        <DialogHeader className="pr-7 text-left">
          <DialogTitle className="leading-snug tracking-normal">{label}</DialogTitle>
          <DialogDescription>Valores mensais e acumulado de janeiro a dezembro.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button variant="ghost" size="icon" className="size-11" aria-label="Ano anterior" onClick={() => { setYear(year - 1); setSelected(null); }}><ChevronLeft /></Button>
          <span className="text-center font-mono font-semibold">{year}</span>
          <Button variant="ghost" size="icon" className="size-11" aria-label="Próximo ano" onClick={() => { setYear(year + 1); setSelected(null); }}><ChevronRight /></Button>
        </div>
        <Button variant={current ? "secondary" : "default"} aria-pressed={!current} className="h-auto min-h-11 flex-wrap justify-between gap-2 py-3" onClick={() => setSelected(null)}>
          <span>Visão do ano</span><span className="font-mono">{brl(history.annual.summary[metric])}</span>
        </Button>
        <div aria-label="Meses do ano" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {history.months.map((item) => (
            <Button key={item.key} variant={selected === item.key ? "default" : "secondary"} aria-label={`Ver ${item.label} ${year}`} aria-pressed={selected === item.key} className="h-16 min-w-0 flex-col gap-1 px-1" onClick={() => setSelected(item.key)}>
              <span className="text-xs">{item.label}</span><span className="font-mono text-xs">{brl(item.summary[metric])}</span>
            </Button>
          ))}
        </div>
        <section aria-label={`Detalhes de ${label} em ${period}`} className="min-w-0 border-t border-border pt-4">
          <h2 className="text-lg font-bold">{period}</h2>
          <p className={`mt-2 break-words font-mono text-2xl ${metric === "balance" && summary.balance < 0 ? "text-destructive" : "text-primary"}`}>{brl(summary[metric])}</p>
          {!summary.list.length ? <p className="mt-4 text-sm text-muted-foreground">Nenhum lançamento neste período.</p> : <dl className="mt-4 space-y-3 text-sm">
            {metric === "income" && <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Lançamentos de entrada</dt><dd className="font-mono">{summary.list.filter((tx) => tx.type === "ganho").length}</dd></div>}
            {metric === "out" && <>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Despesas fixas</dt><dd className="font-mono text-xs sm:text-sm">{brl(summary.fixed)}</dd></div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Despesas variáveis</dt><dd className="font-mono text-xs sm:text-sm">{brl(summary.variable)}</dd></div>
            </>}
            {metric === "balance" && <>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Entradas</dt><dd className="font-mono text-xs sm:text-sm">{brl(summary.income)}</dd></div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Saídas</dt><dd className="font-mono text-xs sm:text-sm">{brl(summary.out)}</dd></div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2"><dt>Taxa de poupança</dt><dd className="font-mono">{(summary.savingsRate * 100).toFixed(1)}%</dd></div>
            </>}
          </dl>}
        </section>
      </DialogContent>
    </Dialog>
  );
}