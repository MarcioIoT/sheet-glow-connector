import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { brl, rule503020, rule503020Status, spendByCategory, summarize, type Tx } from "@/lib/finance";
import { healthHistory } from "@/lib/health-history";

type Summary = ReturnType<typeof summarize>;
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

function buckets(s: Summary) {
  const r = rule503020(s);
  return [
    { key: "needs", label: "Necessidades", color: "bg-chart-3", ideal: 0.5, share: r.needs, value: r.needsValue, ok: r.needs <= 0.5, hint: "até 50%" },
    { key: "wants", label: "Desejos", color: "bg-chart-2", ideal: 0.3, share: r.wants, value: s.nonEssential, ok: r.wants <= 0.3, hint: "até 30%" },
    { key: "future", label: "Futuro", color: "bg-chart-1", ideal: 0.2, share: r.savings, value: Math.max(0, s.balance), ok: r.savings >= 0.2, hint: "20% ou mais" },
  ];
}

/** Barra tricolor: cada faixa ocupa sua fatia da renda; se os gastos passam da renda, as faixas se ajustam para caber. */
function TriBar({ s, className = "h-3" }: { s: Summary; className?: string }) {
  const items = buckets(s);
  const total = items.reduce((a, b) => a + b.share, 0);
  if (s.income <= 0 || total <= 0) return <span className={`block rounded-full bg-secondary ${className}`} />;
  const scale = Math.max(1, total);
  return (
    <span className={`flex overflow-hidden rounded-full bg-secondary ${className}`}>
      {items.map((b) => <span key={b.key} className={`block h-full ${b.color}`} style={{ width: `${(b.share / scale) * 100}%` }} />)}
    </span>
  );
}

export function RuleDetails({ txs, month, summary }: { txs: Tx[]; month: string; summary: Summary }) {
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const [selected, setSelected] = useState<string | null>(month);
  const history = useMemo(() => healthHistory(txs, {}, year), [txs, year]);
  const current = history.months.find((item) => item.key === selected);
  const periodSummary = current?.summary ?? history.annual.summary;
  const period = current ? `${current.label} ${year}` : `Ano ${year}`;
  const cardStatus = rule503020Status(rule503020(summary), summary.income);
  const periodStatus = rule503020Status(rule503020(periodSummary), periodSummary.income);
  const annualStatus = rule503020Status(rule503020(history.annual.summary), history.annual.summary.income);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" aria-label="Ver detalhes da regra 50/30/20" onClick={() => { setYear(Number(month.slice(0, 4))); setSelected(month); }} className="block h-auto min-w-0 whitespace-normal rounded-3xl bg-card p-4 text-left font-normal hover:bg-secondary hover:text-foreground md:col-span-3 md:p-6">
          <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <span className="min-w-0 text-sm font-semibold text-muted-foreground">Regra 50/30/20</span>
            <span className="flex shrink-0 items-center gap-1 text-sm font-semibold"><span className={cardStatus.ok ? "text-success" : summary.income > 0 ? "text-destructive" : "text-muted-foreground"}>{cardStatus.label}</span><ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" /></span>
          </span>
          <span className="relative mt-4 block">
            <TriBar s={summary} className="h-4" />
            {summary.income > 0 && [0.5, 0.8].map((mark) => <span key={mark} aria-hidden="true" className="absolute -top-1 h-6 w-0.5 bg-foreground/60" style={{ left: `${mark * 100}%` }} />)}
          </span>
          <span className="mt-4 grid grid-cols-3 gap-2">
            {buckets(summary).map((b) => (
              <span key={b.key} className="block min-w-0">
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"><span className={`size-2 shrink-0 rounded-full ${b.color}`} /><span className="truncate">{b.label}</span></span>
                <span className={`mt-1 block font-mono text-lg ${summary.income <= 0 ? "text-muted-foreground" : b.ok ? "text-foreground" : "text-destructive"}`}>{summary.income > 0 ? pct(b.share) : "—"}</span>
                <span className="block text-xs text-muted-foreground">ideal {b.hint}</span>
              </span>
            ))}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-6">
        <DialogHeader className="pr-7 text-left">
          <DialogTitle className="leading-snug tracking-normal">Regra 50/30/20</DialogTitle>
          <DialogDescription>Da sua renda: até 50% para necessidades, até 30% para desejos e pelo menos 20% para o futuro.</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button variant="ghost" size="icon" className="size-11" aria-label="Ano anterior" onClick={() => { setYear(year - 1); setSelected(null); }}><ChevronLeft /></Button>
          <span className="text-center font-mono font-semibold">{year}</span>
          <Button variant="ghost" size="icon" className="size-11" aria-label="Próximo ano" onClick={() => { setYear(year + 1); setSelected(null); }}><ChevronRight /></Button>
        </div>
        <Button variant={current ? "secondary" : "default"} aria-pressed={!current} className="h-11 justify-between" onClick={() => setSelected(null)}><span>Visão do ano</span><span className="text-xs">{annualStatus.label}</span></Button>
        <div aria-label="Meses do ano" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {history.months.map((item) => {
            const r = rule503020(item.summary);
            return (
              <Button key={item.key} variant={selected === item.key ? "default" : "secondary"} aria-label={`Ver ${item.label} ${year}`} aria-pressed={selected === item.key} className="h-auto min-w-0 flex-col items-stretch gap-1 px-2 py-2" onClick={() => setSelected(item.key)}>
                <span className="text-xs">{item.label}</span>
                <span className="block rounded-full bg-background p-0.5"><TriBar s={item.summary} className="h-1.5" /></span>
                <span className="font-mono text-[11px] leading-none">{item.summary.income > 0 ? `${(r.needs * 100).toFixed(0)}/${(r.wants * 100).toFixed(0)}/${(r.savings * 100).toFixed(0)}` : "—"}</span>
              </Button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">Em cada mês: necessidades / desejos / futuro, em % da renda.</p>

        <section aria-label={`Detalhes de ${period}`} className="min-w-0 border-t border-border pt-4">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <h2 className="text-lg font-bold">{period}</h2>
            <p className={`text-sm font-semibold ${periodStatus.ok ? "text-success" : periodSummary.income > 0 ? "text-destructive" : "text-muted-foreground"}`}>{periodStatus.label}</p>
          </div>
          {!periodSummary.list.length ? <p className="mt-4 text-sm text-muted-foreground">Nenhum lançamento neste período.</p> : <>
            <p className="mt-1 text-xs text-muted-foreground">Renda do período: <span className="font-mono">{brl(periodSummary.income)}</span></p>
            <div className="mt-4 space-y-4">
              {buckets(periodSummary).map((b) => (
                <div key={b.key}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2"><span className={`size-2 shrink-0 rounded-full ${b.color}`} /><span className="truncate font-semibold">{b.label}</span></span>
                    <span className={`font-mono ${periodSummary.income <= 0 ? "text-muted-foreground" : b.ok ? "text-success" : "text-destructive"}`}>{periodSummary.income > 0 ? pct(b.share) : "—"} <span className="text-muted-foreground">/ ideal {pct(b.ideal)}</span></span>
                  </div>
                  <div className="relative mt-1 h-2 rounded-full bg-secondary">
                    <div className={`h-2 rounded-full ${b.color}`} style={{ width: `${Math.min(100, b.share * 100)}%` }} />
                    <div className="absolute -top-[3px] h-3.5 w-0.5 bg-foreground" style={{ left: `${b.ideal * 100}%` }} />
                  </div>
                  <p className="mt-1 break-words font-mono text-xs text-muted-foreground">{brl(b.value)} · ideal {b.key === "future" ? "a partir de" : "até"} {brl(periodSummary.income * b.ideal)}</p>
                </div>
              ))}
            </div>
            {periodSummary.balance < 0 && <p className="mt-3 text-xs text-destructive">Os gastos passaram da renda em {brl(-periodSummary.balance)}; nada sobrou para o futuro.</p>}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {[{ title: "O que entrou em Necessidades", wants: false }, { title: "O que entrou em Desejos", wants: true }].map((group) => {
                const rows = spendByCategory(periodSummary, group.wants);
                return (
                  <div key={group.title} className="min-w-0">
                    <h3 className="text-sm font-semibold">{group.title}</h3>
                    {rows.length ? <ul className="mt-2 divide-y divide-border">
                      {rows.map(([category, value]) => <li key={category} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2 text-xs"><span className="truncate">{category}</span><span className="font-mono">{brl(value)}</span></li>)}
                    </ul> : <p className="mt-2 text-xs text-muted-foreground">Nada lançado.</p>}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">Desejos são os gastos marcados como não essenciais; o restante das saídas conta como necessidade. Futuro é o que sobrou da renda.</p>
          </>}
        </section>
      </DialogContent>
    </Dialog>
  );
}
