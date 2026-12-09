import { useEffect, useState } from "react";
import { brl, challenge52Total, emergencyTarget, fireNumber, monthsToGoal, rule503020, summarize } from "@/lib/finance";

import { Button } from "@/components/ui/button";

type S = ReturnType<typeof summarize>;
const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

function useLocal<T>(key: string, init: T) {
  const [v, setV] = useState(init);
  const [ready, setReady] = useState(false);
  useEffect(() => { const r = localStorage.getItem(key); if (r) setV(JSON.parse(r) as T); setReady(true); }, [key]);
  useEffect(() => { if (ready) localStorage.setItem(key, JSON.stringify(v)); }, [key, v, ready]);
  return [v, setV] as const;
}

const card = "min-w-0 rounded-3xl bg-card p-4 md:p-6";
const input = "min-h-11 min-w-0 w-full rounded-lg bg-secondary px-3 py-2 font-mono text-base md:text-sm";

export function Methods({ s }: { s: S }) {
  const r = rule503020(s);
  const [saved, setSaved] = useLocal("fluxo.reserva", 0);
  const [weeks, setWeeks] = useLocal<number[]>("fluxo.52", []);
  const [base, setBase] = useLocal("fluxo.52base", 5);
  const [rate, setRate] = useLocal("fluxo.taxa", 10);
  const [invested, setInvested] = useLocal("fluxo.patrimonio", 0);

  const target = emergencyTarget(r.needsValue);
  const fire = fireNumber(s.out);
  const aporte = Math.max(0, s.balance);
  const months = monthsToGoal(fire, invested, aporte, rate / 100);

  const bars = [
    { label: "Necessidades", ideal: 0.5, v: r.needs, ok: r.needs <= 0.5 },
    { label: "Desejos", ideal: 0.3, v: r.wants, ok: r.wants <= 0.3 },
    { label: "Poupança", ideal: 0.2, v: r.savings, ok: r.savings >= 0.2 },
  ];

  return (
    <div className="mt-5 grid gap-4 md:mt-0 md:grid-cols-2">
      <section className={card}>
        <h2 className="text-xl font-extrabold">Regra 50/30/20</h2>
        <p className="mt-1 text-sm text-muted-foreground">50% para o essencial, 30% para desejos, 20% para o futuro.</p>
        <div className="mt-5 space-y-4">
          {bars.map((b) => (
            <div key={b.label}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-xs sm:text-sm"><span>{b.label}</span><span className={`font-mono ${b.ok ? "text-success" : "text-destructive"}`}>{pct(b.v)} <span className="text-muted-foreground">/ ideal {pct(b.ideal)}</span></span></div>
              <div className="relative mt-1 h-2 rounded-full bg-secondary">
                <div className={`h-2 rounded-full ${b.ok ? "bg-primary" : "bg-destructive"}`} style={{ width: `${Math.min(100, b.v * 100)}%` }} />
                <div className="absolute top-[-3px] h-3.5 w-0.5 bg-foreground" style={{ left: `${b.ideal * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
        {s.income === 0 && <p className="mt-4 text-xs text-muted-foreground">Sem entradas neste mês para comparar.</p>}
      </section>

      <section className={card}>
        <h2 className="text-xl font-extrabold">Reserva de emergência</h2>
        <p className="mt-1 text-sm text-muted-foreground">6 meses do seu custo essencial ({brl(r.needsValue)}/mês neste mês).</p>
        <p className="mt-4 break-words font-mono text-2xl md:text-3xl">{brl(target)}</p>
        <label className="mt-4 block text-xs text-muted-foreground">Quanto você já tem guardado
          <input type="number" aria-label="Reserva atual" value={saved} onChange={(e) => setSaved(Number(e.target.value))} className={input} />
        </label>
        <div className="mt-3 h-2 rounded-full bg-secondary"><div className="h-2 rounded-full bg-primary" style={{ width: `${target ? Math.min(100, (saved / target) * 100) : 0}%` }} /></div>
        <p className="mt-2 text-xs text-muted-foreground">{target ? `${pct(Math.min(1, saved / target))} concluído · faltam ${brl(Math.max(0, target - saved))}` : "Lance gastos essenciais para calcular."}</p>
      </section>

      <section className={card}>
        <h2 className="text-xl font-extrabold">Independência financeira (regra dos 4%)</h2>
        <p className="mt-1 text-sm text-muted-foreground">Patrimônio de 25× seus gastos anuais permite retirar 4% ao ano.</p>
        <p className="mt-4 break-words font-mono text-2xl md:text-3xl">{brl(fire)}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-muted-foreground">Já investido<input type="number" aria-label="Patrimônio investido" value={invested} onChange={(e) => setInvested(Number(e.target.value))} className={input} /></label>
          <label className="text-xs text-muted-foreground">Rendimento ao ano (%)<input type="number" aria-label="Rendimento anual" value={rate} onChange={(e) => setRate(Number(e.target.value))} className={input} /></label>
        </div>
        <p className="mt-3 text-sm">{aporte > 0 && Number.isFinite(months) ? <>Investindo a sobra de {brl(aporte)}/mês, você chega lá em <b className="text-primary">{Math.floor(months / 12)} anos e {months % 12} meses</b>.</> : "Tenha sobra no mês para projetar o prazo."}</p>
      </section>

      <section className={card}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-extrabold">Desafio das 52 semanas</h2>
            <p className="mt-1 text-sm text-muted-foreground">Na semana N, guarde N × o valor base.</p>
          </div>
          <label className="shrink-0 text-xs text-muted-foreground">Base<input type="number" aria-label="Valor base do desafio" value={base} onChange={(e) => setBase(Number(e.target.value))} className="min-h-11 w-20 rounded-lg bg-secondary px-3 py-2 font-mono text-base md:text-sm" /></label>
        </div>
        <p className="mt-3 font-mono text-sm">{brl(challenge52Total(weeks, base))} <span className="text-muted-foreground">de {brl(1378 * base)}</span></p>
        <div className="mt-3 grid grid-cols-7 gap-1.5 sm:grid-cols-13">
          {Array.from({ length: 52 }, (_, i) => i + 1).map((w) => {
            const on = weeks.includes(w);
            return <Button variant="ghost" key={w} aria-label={`Semana ${w}`} aria-pressed={on} onClick={() => setWeeks(on ? weeks.filter((x) => x !== w) : [...weeks, w])} className={`h-auto min-h-11 aspect-square min-w-0 rounded-md p-0 font-mono text-xs sm:min-h-0 sm:text-[10px] ${on ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>{w}</Button>;
          })}
        </div>
      </section>
    </div>
  );
}
