import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { MONTHS, monthKey, type Tx } from "@/lib/finance";

const keyOf = (year: number, index: number) => `${year}-${String(index + 1).padStart(2, "0")}`;

/** Data do cabeçalho: abre um seletor para ir direto a qualquer mês e ano. */
export function MonthPicker({ month, txs, onChange }: { month: string; txs: Tx[]; onChange: (month: string) => void }) {
  const [y, m] = month.split("-").map(Number) as [number, number];
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(y);
  const withData = useMemo(() => new Set(txs.map((t) => monthKey(t.date))), [txs]);
  const now = new Date();
  const today = keyOf(now.getFullYear(), now.getMonth());
  const pick = (key: string) => { onChange(key); setOpen(false); };

  return (
    <Popover open={open} onOpenChange={(next) => { if (next) setYear(y); setOpen(next); }}>
      <PopoverTrigger asChild>
        <Button variant="ghost" aria-label={`Escolher mês e ano, atual ${MONTHS[m - 1]} ${y}`} className="h-11 w-28 gap-1 rounded-full px-2 font-mono text-sm font-normal hover:bg-secondary hover:text-foreground md:w-32">
          <span>{MONTHS[m - 1]} {y}</span><ChevronDown aria-hidden="true" className={`size-3.5 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" sideOffset={10} className="w-[min(18rem,calc(100vw-2rem))] rounded-2xl border-border bg-card p-3">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <Button variant="ghost" size="icon" aria-label="Ano anterior" onClick={() => setYear(year - 1)} className="size-11 rounded-full hover:bg-secondary hover:text-foreground"><ChevronLeft className="size-4" /></Button>
          <span className="text-center font-mono font-semibold">{year}</span>
          <Button variant="ghost" size="icon" aria-label="Próximo ano" onClick={() => setYear(year + 1)} className="size-11 rounded-full hover:bg-secondary hover:text-foreground"><ChevronRight className="size-4" /></Button>
        </div>
        <div aria-label={`Meses de ${year}`} className="mt-2 grid grid-cols-3 gap-2">
          {MONTHS.map((label, index) => {
            const key = keyOf(year, index);
            const active = key === month;
            return (
              <Button key={key} variant={active ? "default" : "secondary"} aria-label={`Ir para ${label} ${year}`} aria-pressed={active} onClick={() => pick(key)} className={`h-12 flex-col gap-1 rounded-xl px-1 ${key === today && !active ? "ring-1 ring-primary" : ""}`}>
                <span className="text-sm">{label}</span>
                <span aria-hidden="true" className={`size-1 rounded-full ${withData.has(key) ? (active ? "bg-primary-foreground" : "bg-primary") : "bg-transparent"}`} />
              </Button>
            );
          })}
        </div>
        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground"><span className="size-1 shrink-0 rounded-full bg-primary" />mês com lançamentos</p>
          <Button variant="ghost" size="sm" onClick={() => pick(today)} className="h-9 rounded-full text-xs hover:bg-secondary hover:text-foreground">Mês atual</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
