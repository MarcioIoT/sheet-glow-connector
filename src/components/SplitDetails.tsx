import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { brl, essentialSplit, fixedVariableSplit, paymentSplit, spendByCategory, spendByPayment, spendByType, summarize, type Tx } from "@/lib/finance";
import { healthHistory } from "@/lib/health-history";

type Summary = ReturnType<typeof summarize>;
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

type Kind = "essential" | "type" | "payment";

const TEXT: Record<Kind, { title: string; trigger: string; description: string; legend: string; note: string }> = {
  essential: {
    title: "Essenciais × Não essenciais", trigger: "Ver detalhes de essenciais e não essenciais",
    description: "Quanto das suas saídas foi essencial e quanto não foi, mês a mês e no ano.",
    legend: "Em cada mês: essenciais / não essenciais, em % das saídas.",
    note: "Não essenciais são os gastos marcados assim na planilha; todas as outras saídas contam como essenciais.",
  },
  type: {
    title: "Fixos × Variáveis", trigger: "Ver detalhes de gastos fixos e variáveis",
    description: "Quanto das suas saídas é despesa fixa e quanto é variável, mês a mês e no ano.",
    legend: "Em cada mês: fixos / variáveis, em % das saídas.",
    note: "Fixos e variáveis seguem o tipo de cada lançamento na planilha.",
  },
  payment: {
    title: "Cartão de crédito × À vista", trigger: "Ver detalhes de cartão de crédito e pagamentos à vista",
    description: "Quanto das suas saídas foi para a fatura do cartão e quanto já saiu da conta, mês a mês e no ano.",
    legend: "Em cada mês: cartão de crédito / à vista, em % das saídas.",
    note: "O cartão de crédito aparece por categoria e conta no mês da compra, pela data do lançamento; à vista aparece por forma de pagamento (Pix, débito, dinheiro, boleto, transferência).",
  },
};

function groups(s: Summary, kind: Kind) {
  if (kind === "payment") {
    const split = paymentSplit(s);
    return [
      { key: "credit", label: "Cartão de crédito", color: "bg-chart-2", value: split.credit, share: split.creditShare, rows: () => spendByPayment(s, true) },
      { key: "immediate", label: "À vista", color: "bg-chart-1", value: split.immediate, share: split.immediateShare, rows: () => spendByPayment(s, false) },
    ];
  }
  if (kind === "type") {
    const split = fixedVariableSplit(s);
    return [
      { key: "fixed", label: "Fixos", color: "bg-chart-4", value: split.fixed, share: split.fixedShare, rows: () => spendByType(s, "fixa") },
      { key: "variable", label: "Variáveis", color: "bg-chart-5", value: split.variable, share: split.variableShare, rows: () => spendByType(s, "variavel") },
    ];
  }
  const split = essentialSplit(s);
  return [
    { key: "essential", label: "Essenciais", color: "bg-chart-3", value: split.essential, share: split.essentialShare, rows: () => spendByCategory(s, false) },
    { key: "nonEssential", label: "Não essenciais", color: "bg-chart-2", value: split.nonEssential, share: split.nonEssentialShare, rows: () => spendByCategory(s, true) },
  ];
}

/** Barra de duas faixas: a fatia de cada grupo no total das saídas. */
function SplitBar({ s, kind, className = "h-3" }: { s: Summary; kind: Kind; className?: string }) {
  if (s.out <= 0) return <span className={`block rounded-full bg-secondary ${className}`} />;
  return (
    <span className={`flex overflow-hidden rounded-full bg-secondary ${className}`}>
      {groups(s, kind).map((g) => <span key={g.key} className={`block h-full ${g.color}`} style={{ width: `${g.share * 100}%` }} />)}
    </span>
  );
}

/** Indicador do painel que divide as saídas em dois grupos e abre a comparação por mês e por ano. */
export function SplitDetails({ kind, txs, month, summary }: { kind: Kind; txs: Tx[]; month: string; summary: Summary }) {
  const [year, setYear] = useState(Number(month.slice(0, 4)));
  const [selected, setSelected] = useState<string | null>(month);
  const history = useMemo(() => healthHistory(txs, {}, year), [txs, year]);
  const current = history.months.find((item) => item.key === selected);
  const periodSummary = current?.summary ?? history.annual.summary;
  const period = current ? `${current.label} ${year}` : `Ano ${year}`;
  const text = TEXT[kind];
  const annual = groups(history.annual.summary, kind);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" aria-label={text.trigger} onClick={() => { setYear(Number(month.slice(0, 4))); setSelected(month); }} className="block h-auto min-w-0 whitespace-normal rounded-3xl bg-card p-4 text-left font-normal hover:bg-secondary hover:text-foreground md:p-6">
          <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-sm font-semibold text-muted-foreground"><span className="min-w-0">{text.title}</span><ChevronRight aria-hidden="true" /></span>
          <span className="mt-3 block"><SplitBar s={summary} kind={kind} /></span>
          <span className="mt-3 grid grid-cols-2 gap-3">
            {groups(summary, kind).map((g) => (
              <span key={g.key} className="block min-w-0">
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"><span className={`size-2 shrink-0 rounded-full ${g.color}`} /><span className="truncate">{g.label}</span></span>
                <span className="mt-1 block break-words font-mono text-base lg:text-lg">{brl(g.value)}</span>
                <span className="block text-xs text-muted-foreground">{summary.out > 0 ? `${pct(g.share)} das saídas` : "—"}</span>
              </span>
            ))}
          </span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-lg p-4 sm:p-6">
        <DialogHeader className="pr-7 text-left">
          <DialogTitle className="leading-snug tracking-normal">{text.title}</DialogTitle>
          <DialogDescription>{text.description}</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button variant="ghost" size="icon" className="size-11" aria-label="Ano anterior" onClick={() => { setYear(year - 1); setSelected(null); }}><ChevronLeft /></Button>
          <span className="text-center font-mono font-semibold">{year}</span>
          <Button variant="ghost" size="icon" className="size-11" aria-label="Próximo ano" onClick={() => { setYear(year + 1); setSelected(null); }}><ChevronRight /></Button>
        </div>
        <Button variant={current ? "secondary" : "default"} aria-pressed={!current} className="h-auto min-h-11 flex-wrap justify-between gap-2 py-3" onClick={() => setSelected(null)}>
          <span>Visão do ano</span><span className="font-mono text-xs">{history.annual.summary.out > 0 ? annual.map((g) => `${pct(g.share)} ${g.label.toLowerCase()}`).join(" · ") : "—"}</span>
        </Button>
        <div aria-label="Meses do ano" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {history.months.map((item) => {
            return (
              <Button key={item.key} variant={selected === item.key ? "default" : "secondary"} aria-label={`Ver ${item.label} ${year}`} aria-pressed={selected === item.key} className="h-auto min-w-0 flex-col items-stretch gap-1 px-2 py-2" onClick={() => setSelected(item.key)}>
                <span className="text-xs">{item.label}</span>
                <span className="block rounded-full bg-background p-0.5"><SplitBar s={item.summary} kind={kind} className="h-1.5" /></span>
                <span className="font-mono text-[11px] leading-none">{item.summary.out > 0 ? groups(item.summary, kind).map((g) => (g.share * 100).toFixed(0)).join("/") : "—"}</span>
              </Button>
            );
          })}
        </div>
        <p className="text-xs text-muted-foreground">{text.legend}</p>

        <section aria-label={`Detalhes de ${period}`} className="min-w-0 border-t border-border pt-4">
          <h2 className="text-lg font-bold">{period}</h2>
          {periodSummary.out <= 0 ? <p className="mt-4 text-sm text-muted-foreground">Nenhuma saída neste período.</p> : <>
            <p className="mt-1 text-xs text-muted-foreground">Saídas do período: <span className="font-mono">{brl(periodSummary.out)}</span></p>
            <div className="mt-4"><SplitBar s={periodSummary} kind={kind} className="h-4" /></div>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {groups(periodSummary, kind).map((g) => {
                const rows = g.rows();
                return (
                  <div key={g.key} className="min-w-0">
                    <h3 className="flex min-w-0 items-center gap-2 text-sm font-semibold"><span className={`size-2 shrink-0 rounded-full ${g.color}`} /><span className="truncate">{g.label}</span></h3>
                    <p className="mt-1 break-words font-mono text-xl">{brl(g.value)}</p>
                    <p className="text-xs text-muted-foreground">{pct(g.share)} das saídas{periodSummary.income > 0 ? ` · ${pct(g.value / periodSummary.income)} da renda` : ""}</p>
                    {rows.length ? <ul className="mt-2 divide-y divide-border">
                      {rows.map(([category, value]) => <li key={category} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-2 text-xs"><span className="truncate">{category}</span><span className="font-mono">{brl(value)}</span></li>)}
                    </ul> : <p className="mt-2 text-xs text-muted-foreground">Nada lançado.</p>}
                  </div>
                );
              })}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">{text.note}</p>
          </>}
        </section>
      </DialogContent>
    </Dialog>
  );
}
