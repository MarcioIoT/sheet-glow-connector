import { describe, expect, it } from "vitest";
import { essentialSplit, fixedVariableSplit, parseQuick, paymentSplit, spendByPayment, rule503020Status, spendByCategory, spendByType, summarize, type Tx } from "../lib/finance";

const base = { payment: "Pix", description: "x", essential: true } as const;
const txs: Tx[] = [
  { ...base, id: "1", date: "2026-11-05", type: "ganho", category: "Salário CLT", amount: 1000, essential: null },
  { ...base, id: "2", date: "2026-11-06", type: "fixa", category: "Moradia", amount: 400 },
  { ...base, id: "3", date: "2026-11-07", type: "variavel", category: "Lazer & Passeios", amount: 100, essential: false },
  { ...base, id: "4", date: "2026-10-07", type: "variavel", category: "Lazer & Passeios", amount: 999 },
];

describe("summarize", () => {
  it("sobra = entradas - fixas - variáveis do mês", () => {
    const s = summarize(txs, "2026-11");
    expect(s.balance).toBe(500);
    expect(s.savingsRate).toBe(0.5);
  });
});

describe("parseQuick", () => {
  it("lê valor, categoria e forma de pagamento", () => {
    const t = parseQuick("uber 25,90 no crédito", "2026-12-01");
    expect(t?.amount).toBe(25.9);
    expect(t?.category).toBe("Uber & Corridas");
    expect(t?.payment).toBe("Cartão de Crédito");
  });
});

describe("regra 50/30/20 — diagnóstico", () => {
  const status = (needs: number, wants: number, savings: number, income = 1000) =>
    rule503020Status({ needs, wants, savings, needsValue: needs * income }, income).label;
  it("is balanced at exactly 50% needs, 30% wants and 20% future", () => {
    expect(rule503020Status({ needs: 0.5, wants: 0.3, savings: 0.2, needsValue: 500 }, 1000)).toEqual({ ok: true, label: "Equilibrado" });
  });
  it("flags needs above 50% of income first", () => {
    expect(status(0.6, 0.35, 0.05)).toBe("Necessidades sob pressão");
  });
  it("flags wants above 30% of income", () => {
    expect(status(0.4, 0.45, 0.15)).toBe("Desejos elevados");
  });
  it("flags a future share below 20%", () => {
    expect(status(0.5, 0.3, 0.1)).toBe("Futuro abaixo do ideal");
  });
  it("gives no verdict without income", () => {
    expect(status(0, 0, 0, 0)).toBe("Sem entradas no período");
  });
});

describe("essenciais × não essenciais", () => {
  it("splits outflows: anything not marked non-essential is essential", () => {
    const split = essentialSplit(summarize(txs, "2026-11"));
    expect(split.essential).toBe(400);
    expect(split.nonEssential).toBe(100);
    expect(split.essentialShare).toBe(0.8);
    expect(split.nonEssentialShare).toBe(0.2);
  });
  it("has no shares without outflows", () => {
    const split = essentialSplit(summarize(txs, "2026-01"));
    expect(split.essentialShare).toBe(0);
    expect(split.nonEssentialShare).toBe(0);
  });
  it("lists each group's categories", () => {
    const s = summarize(txs, "2026-11");
    expect(spendByCategory(s, false)).toEqual([["Moradia", 400]]);
    expect(spendByCategory(s, true)).toEqual([["Lazer & Passeios", 100]]);
  });
});

describe("fixos × variáveis", () => {
  it("splits outflows by expense type with each share of the total", () => {
    const split = fixedVariableSplit(summarize(txs, "2026-11"));
    expect(split.fixed).toBe(400);
    expect(split.variable).toBe(100);
    expect(split.fixedShare).toBe(0.8);
    expect(split.variableShare).toBe(0.2);
  });
  it("has no shares without outflows", () => {
    const split = fixedVariableSplit(summarize(txs, "2026-01"));
    expect(split.fixedShare).toBe(0);
    expect(split.variableShare).toBe(0);
  });
  it("lists each type's categories", () => {
    const s = summarize(txs, "2026-11");
    expect(spendByType(s, "fixa")).toEqual([["Moradia", 400]]);
    expect(spendByType(s, "variavel")).toEqual([["Lazer & Passeios", 100]]);
  });
});

describe("cartão de crédito × à vista", () => {
  const paid: Tx[] = [
    { ...base, id: "a", date: "2026-11-05", type: "ganho", category: "Salário CLT", amount: 1000, essential: null, payment: "Cartão de Crédito" },
    { ...base, id: "b", date: "2026-11-06", type: "variavel", category: "Lazer & Passeios", amount: 100, payment: "Cartão de Crédito" },
    { ...base, id: "c", date: "2026-11-07", type: "fixa", category: "Moradia", amount: 250, payment: "Pix" },
    { ...base, id: "d", date: "2026-11-08", type: "variavel", category: "Farmácia & Saúde", amount: 50, payment: "Cartão de Débito" },
  ];
  it("counts only credit-card outflows as the future bill; everything else is immediate", () => {
    const split = paymentSplit(summarize(paid, "2026-11"));
    expect(split.credit).toBe(100);
    expect(split.immediate).toBe(300);
    expect(split.creditShare).toBe(0.25);
    expect(split.immediateShare).toBe(0.75);
  });
  it("has no shares without outflows", () => {
    const split = paymentSplit(summarize(paid, "2026-01"));
    expect(split.creditShare).toBe(0);
    expect(split.immediateShare).toBe(0);
  });
  it("lists the card by category and immediate payments by method", () => {
    const s = summarize(paid, "2026-11");
    expect(spendByPayment(s, true)).toEqual([["Lazer & Passeios", 100]]);
    expect(spendByPayment(s, false)).toEqual([["Pix", 250], ["Cartão de Débito", 50]]);
  });
});

import { nextTxId } from "@/lib/finance";
describe("nextTxId", () => {
  it("continua a sequência da planilha", () => {
    expect(nextTxId([{ id: "L122" }, { id: "L014" }, { id: "L1797012892550" }])).toBe("L123");
    expect(nextTxId([])).toBe("L001");
  });
});
