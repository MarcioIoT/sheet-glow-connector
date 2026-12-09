import { healthScore, MONTHS, summarize, type Tx } from "@/lib/finance";

export function healthHistory(txs: Tx[], goals: Record<string, number>, year: number) {
  const months = MONTHS.map((label, index) => {
    const key = `${year}-${String(index + 1).padStart(2, "0")}`;
    const summary = summarize(txs, key);
    return { key, label, summary, score: summary.list.length ? healthScore(summary, goals) : null };
  });
  const summary = months.reduce<ReturnType<typeof summarize>>((total, month) => {
    const s = month.summary;
    const byCategory = { ...total.byCategory };
    for (const [category, value] of Object.entries(s.byCategory)) {
      byCategory[category] = (byCategory[category] ?? 0) + value;
    }
    return {
      list: [...total.list, ...s.list], income: total.income + s.income,
      fixed: total.fixed + s.fixed, variable: total.variable + s.variable,
      out: total.out + s.out, balance: total.balance + s.balance,
      nonEssential: total.nonEssential + s.nonEssential, savingsRate: 0, byCategory,
    };
  }, summarize([], ""));
  summary.savingsRate = summary.income > 0 ? summary.balance / summary.income : 0;
  const annualGoals = Object.fromEntries(Object.entries(goals).map(([category, goal]) => [category, goal * 12]));
  return { months, annual: { summary, goals: annualGoals, score: summary.list.length ? healthScore(summary, annualGoals) : null } };
}