import { describe, expect, it } from "vitest";
import { healthHistory } from "@/lib/health-history";
import type { Tx } from "@/lib/finance";

const base = { payment: "Pix", description: "Teste", essential: true };
const txs: Tx[] = [
  { ...base, id: "1", date: "2026-01-01", type: "ganho", category: "Salário", amount: 1000 },
  { ...base, id: "2", date: "2026-01-02", type: "fixa", category: "Moradia", amount: 800 },
  { ...base, id: "3", date: "2026-02-01", type: "ganho", category: "Salário", amount: 3000 },
  { ...base, id: "4", date: "2026-02-02", type: "fixa", category: "Moradia", amount: 900 },
  { ...base, id: "5", date: "2025-12-01", type: "ganho", category: "Salário", amount: 9999 },
];

describe("health history", () => {
  it("shows each month's own transactions and leaves months without records unscored", () => {
    const history = healthHistory(txs, { Moradia: 850 }, 2026);
    expect(history.months).toHaveLength(12);
    expect(history.months[0]?.summary.income).toBe(1000);
    expect(history.months[0]?.summary.out).toBe(800);
    expect(history.months[0]?.summary.balance).toBe(200);
    expect(history.months[1]?.summary.balance).toBe(2100);
    expect(history.months[2]?.score).toBeNull();
  });
  it("aggregates only the chosen calendar year and computes savings from annual totals", () => {
    const { annual } = healthHistory(txs, { Moradia: 850 }, 2026);
    expect(annual.summary.income).toBe(4000);
    expect(annual.summary.out).toBe(1700);
    expect(annual.summary.balance).toBe(2300);
    expect(annual.summary.savingsRate).toBe(0.575);
  });
  it("uses twelve monthly budgets for the annual score", () => {
    const { annual } = healthHistory(txs, { Moradia: 850 }, 2026);
    expect(annual.goals['Moradia']).toBe(10200);
    expect(annual.score).toBe(100);
  });
});