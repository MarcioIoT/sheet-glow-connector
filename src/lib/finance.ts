import { useEffect, useRef, useState } from "react";
import seed from "./seed.json";
import { getSheetId } from "./sheet-config";
import { addSheetTx, listSheetTxs, removeSheetTx, updateSheetTx } from "./sheets.functions";
import { applyPending, enqueue, flushQueue, type PendingOp } from "./offline-queue";

export type TxType = "ganho" | "fixa" | "variavel";
export type Tx = {
  id: string;
  date: string;
  type: TxType;
  category: string;
  description: string;
  amount: number;
  payment: string;
  essential: boolean | null;
};

export const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
export const PAYMENTS = ["Pix", "Cartão de Crédito", "Cartão de Débito", "Dinheiro", "Boleto", "Transferência"];
export const CATEGORIES: Record<TxType, string[]> = {
  ganho: ["Salário PJ", "Salário CLT", "Rendimentos & Investimentos", "Bônus", "Outros Ganhos"],
  fixa: ["Assinaturas & Serviços", "Educação & Cursos", "Energia & Água", "Internet & Celular", "Moradia", "Plano de Saúde", "Transporte"],
  variavel: ["Combustível & Transporte", "Compras & Vestuário", "Farmácia & Saúde", "Lazer & Passeios", "Restaurantes & Delivery", "Supermercado & Alimentação", "Uber & Corridas"],
};
// Metas mensais vindas da aba "2026" da planilha
export const DEFAULT_GOALS: Record<string, number> = {
  "Assinaturas & Serviços": 5, "Educação & Cursos": 100, "Energia & Água": 150, "Internet & Celular": 200,
  Moradia: 2500, "Plano de Saúde": 700, Transporte: 150, "Combustível & Transporte": 450,
  "Compras & Vestuário": 300, "Farmácia & Saúde": 250, "Lazer & Passeios": 400,
  "Restaurantes & Delivery": 300, "Supermercado & Alimentação": 1400, "Uber & Corridas": 150,
};

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const monthKey = (d: string) => d.slice(0, 7);

export function summarize(txs: Tx[], key: string) {
  const list = txs.filter((t) => monthKey(t.date) === key);
  const sum = (f: (t: Tx) => boolean) => list.filter(f).reduce((a, t) => a + t.amount, 0);
  const income = sum((t) => t.type === "ganho");
  const fixed = sum((t) => t.type === "fixa");
  const variable = sum((t) => t.type === "variavel");
  const nonEssential = sum((t) => t.type !== "ganho" && t.essential === false);
  const out = fixed + variable;
  const balance = income - out;
  const savingsRate = income > 0 ? balance / income : 0;
  const byCategory: Record<string, number> = {};
  list.filter((t) => t.type !== "ganho").forEach((t) => (byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount));
  return { list, income, fixed, variable, out, balance, savingsRate, nonEssential, byCategory };
}

/** Nota de saúde 0–100: poupança (50), metas respeitadas (30), gastos essenciais (20). */
export function healthScore(s: ReturnType<typeof summarize>, goals: Record<string, number>) {
  if (s.income === 0 && s.out === 0) return 0;
  const save = Math.max(0, Math.min(1, s.savingsRate / 0.3)) * 50;
  const cats = Object.keys(goals).filter((c) => (goals[c] ?? 0) > 0);
  const within = cats.filter((c) => (s.byCategory[c] ?? 0) <= (goals[c] ?? 0)).length;
  const goalPts = cats.length ? (within / cats.length) * 30 : 30;
  const ess = s.out > 0 ? (1 - s.nonEssential / s.out) * 20 : 20;
  return Math.round(save + goalPts + ess);
}

const KEYWORDS: [RegExp, TxType, string][] = [
  [/uber|99|taxi|corrida/i, "variavel", "Uber & Corridas"],
  [/mercado|carrefour|esfiha|padaria|feira|comida/i, "variavel", "Supermercado & Alimentação"],
  [/ifood|restaurante|jantar|almo[cç]o|lanche|pizza/i, "variavel", "Restaurantes & Delivery"],
  [/posto|gasolina|combust/i, "variavel", "Combustível & Transporte"],
  [/farm[aá]cia|rem[eé]dio/i, "variavel", "Farmácia & Saúde"],
  [/roupa|t[eê]nis|loja|shopping/i, "variavel", "Compras & Vestuário"],
  [/cinema|show|viagem|passeio|bar|festa|confra/i, "variavel", "Lazer & Passeios"],
  [/netflix|spotify|assinatura/i, "fixa", "Assinaturas & Serviços"],
  [/aluguel|condom[ií]nio|rateio/i, "fixa", "Moradia"],
  [/luz|[aá]gua|energia/i, "fixa", "Energia & Água"],
  [/internet|celular|vivo|tim|claro/i, "fixa", "Internet & Celular"],
  [/conv[eê]nio|plano de sa[uú]de/i, "fixa", "Plano de Saúde"],
  [/curso|prova|faculdade|livro/i, "fixa", "Educação & Cursos"],
  [/sal[aá]rio|recebi|pagamento/i, "ganho", "Salário PJ"],
  [/b[oô]nus|13/i, "ganho", "Bônus"],
];

/** Entende frases como "uber 25,90 no crédito" ou "recebi 500 freela". */
export function parseQuick(text: string, today: string): Omit<Tx, "id"> | null {
  const m = text.match(/(\d+(?:[.,]\d{1,2})?)/);
  if (!m?.[1]) return null;
  const amount = parseFloat(m[1].replace(",", "."));
  let type: TxType = "variavel";
  let category = "Compras & Vestuário";
  for (const [re, t, c] of KEYWORDS) if (re.test(text)) { type = t; category = c; break; }
  if (/recebi|ganhei|entrou|freela/i.test(text) && type !== "ganho") { type = "ganho"; category = "Outros Ganhos"; }
  let payment = "Pix";
  if (/cr[eé]dito|cart[aã]o/i.test(text)) payment = "Cartão de Crédito";
  else if (/d[eé]bito/i.test(text)) payment = "Cartão de Débito";
  else if (/dinheiro/i.test(text)) payment = "Dinheiro";
  else if (/boleto/i.test(text)) payment = "Boleto";
  const description = text.replace(m[0], "").replace(/\b(no|na|de|com|reais|r\$)\b/gi, "").replace(/\s+/g, " ").trim() || category;
  const nonEss = ["Restaurantes & Delivery", "Lazer & Passeios", "Compras & Vestuário", "Uber & Corridas"].includes(category);
  return { date: today, type, category, description, amount, payment, essential: type === "ganho" ? null : !nonEss };
}

function usePersisted<T>(key: string, initial: T) {
  const [v, setV] = useState<T>(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const raw = localStorage.getItem(key);
    if (raw) setV(JSON.parse(raw) as T);
    setReady(true);
  }, [key]);
  useEffect(() => { if (ready) localStorage.setItem(key, JSON.stringify(v)); }, [key, v, ready]);
  return [v, setV] as const;
}

/** Próximo ID sequencial no padrão da planilha (L122 → L123), com no mínimo 3 dígitos. */
export function nextTxId(txs: { id: string }[]) {
  const max = txs.reduce((m, t) => { const n = /^L(\d{1,6})$/.exec(t.id); return n ? Math.max(m, Number(n[1])) : m; }, 0);
  return "L" + String(max + 1).padStart(3, "0");
}

export type SyncState = "loading" | "synced" | "offline";

/** Lançamentos vêm da planilha do Google; o navegador guarda só uma cópia para abrir rápido. */
export function useFinance() {
  const [txs, setTxs] = usePersisted<Tx[]>("fluxo.txs", (seed as { tx: Tx[] }).tx);
  const [goals, setGoals] = usePersisted<Record<string, number>>("fluxo.goals", DEFAULT_GOALS);
  const [pending, setPending] = usePersisted<PendingOp[]>("fluxo.pending", []);
  const [sync, setSync] = useState<SyncState>("loading");
  const txsRef = useRef(txs);
  txsRef.current = txs;
  const queueRef = useRef(pending);
  queueRef.current = pending;
  const busy = useRef(false);
  const send = (op: PendingOp) => (op.kind === "add" ? addSheetTx({ data: { ...op.tx, sheet: getSheetId() } }) : op.kind === "update" ? updateSheetTx({ data: { ...op.tx, sheet: getSheetId() } }) : removeSheetTx({ data: { id: op.id, sheet: getSheetId() } }));
  const reload = async () => {
    if (busy.current) return;
    busy.current = true;
    setSync("loading");
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) { setSync("offline"); return; }
      const left = await flushQueue(queueRef.current, send);
      setPending(left); queueRef.current = left;
      const r = await listSheetTxs({ data: { sheet: getSheetId() } });
      if (r.error) { setSync("offline"); return; }
      setTxs(applyPending(r.txs, left));
      setSync(left.length ? "offline" : "synced");
    } catch { setSync("offline"); }
    finally { busy.current = false; }
  };
  useEffect(() => {
    void reload();
    const on = () => void reload();
    const off = () => setSync("offline");
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); };
  }, []);
  const push = (op: PendingOp) => {
    const q = enqueue(queueRef.current, op);
    setPending(q); queueRef.current = q;
    void reload();
  };
  const add = (t: Omit<Tx, "id">) => {
    const tx: Tx = { ...t, id: nextTxId(txsRef.current) };
    txsRef.current = [tx, ...txsRef.current];
    setTxs((p) => [tx, ...p]);
    push({ kind: "add", tx });
  };
  const remove = (id: string) => {
    setTxs((p) => p.filter((t) => t.id !== id));
    push({ kind: "remove", id });
  };
  const update = (tx: Tx) => {
    setTxs((p) => p.map((t) => (t.id === tx.id ? tx : t)));
    push({ kind: "update", tx });
  };
  return { txs, goals, setGoals, add, update, remove, sync, reload, pendingCount: pending.length };
}

/** Saídas divididas em essenciais e não essenciais: o que não está marcado como não essencial conta como essencial. */
export function essentialSplit(s: ReturnType<typeof summarize>) {
  const essential = s.out - s.nonEssential;
  const share = (v: number) => (s.out > 0 ? v / s.out : 0);
  return { essential, nonEssential: s.nonEssential, essentialShare: share(essential), nonEssentialShare: share(s.nonEssential) };
}

/** Saídas por categoria de um dos grupos (essenciais ou não essenciais), da maior para a menor. */
export function spendByCategory(s: ReturnType<typeof summarize>, nonEssential: boolean) {
  const totals: Record<string, number> = {};
  for (const t of s.list) {
    if (t.type === "ganho" || (t.essential === false) !== nonEssential) continue;
    totals[t.category] = (totals[t.category] ?? 0) + t.amount;
  }
  return Object.entries(totals).sort((x, y) => y[1] - x[1]);
}

/** Saídas divididas em despesas fixas e variáveis, com a fatia de cada uma no total. */
export function fixedVariableSplit(s: ReturnType<typeof summarize>) {
  const share = (v: number) => (s.out > 0 ? v / s.out : 0);
  return { fixed: s.fixed, variable: s.variable, fixedShare: share(s.fixed), variableShare: share(s.variable) };
}

/** Saídas por categoria de um tipo de despesa (fixa ou variável), da maior para a menor. */
export function spendByType(s: ReturnType<typeof summarize>, type: Exclude<TxType, "ganho">) {
  const totals: Record<string, number> = {};
  for (const t of s.list) if (t.type === type) totals[t.category] = (totals[t.category] ?? 0) + t.amount;
  return Object.entries(totals).sort((x, y) => y[1] - x[1]);
}

/** Cartão de crédito é a única forma de pagamento que vira fatura; as demais saem da conta na hora. */
export const isCredit = (payment: string) => /cr[eé]dito/i.test(payment);

/** Saídas divididas entre cartão de crédito (fatura a pagar) e pagamento à vista (já saiu da conta). */
export function paymentSplit(s: ReturnType<typeof summarize>) {
  const credit = s.list.filter((t) => t.type !== "ganho" && isCredit(t.payment)).reduce((a, t) => a + t.amount, 0);
  const immediate = s.out - credit;
  const share = (v: number) => (s.out > 0 ? v / s.out : 0);
  return { credit, immediate, creditShare: share(credit), immediateShare: share(immediate) };
}

/** Saídas no cartão de crédito por categoria, ou à vista por forma de pagamento, da maior para a menor. */
export function spendByPayment(s: ReturnType<typeof summarize>, credit: boolean) {
  const totals: Record<string, number> = {};
  for (const t of s.list) {
    if (t.type === "ganho" || isCredit(t.payment) !== credit) continue;
    const key = credit ? t.category : t.payment.trim() || "Não informado";
    totals[key] = (totals[key] ?? 0) + t.amount;
  }
  return Object.entries(totals).sort((x, y) => y[1] - x[1]);
}

/** Regra 50/30/20 (Elizabeth Warren): necessidades, desejos e poupança como % da renda. */
export function rule503020(s: ReturnType<typeof summarize>) {
  const needs = essentialSplit(s).essential;
  const r = (v: number) => (s.income > 0 ? v / s.income : 0);
  return { needs: r(needs), wants: r(s.nonEssential), savings: r(Math.max(0, s.balance)), needsValue: needs };
}

/** Diagnóstico da regra 50/30/20: o primeiro limite estourado, na ordem necessidades > desejos > futuro. */
export function rule503020Status(r: ReturnType<typeof rule503020>, income: number) {
  if (income <= 0) return { ok: false, label: "Sem entradas no período" };
  if (r.needs > 0.5) return { ok: false, label: "Necessidades sob pressão" };
  if (r.wants > 0.3) return { ok: false, label: "Desejos elevados" };
  if (r.savings < 0.2) return { ok: false, label: "Futuro abaixo do ideal" };
  return { ok: true, label: "Equilibrado" };
}

/** Reserva de emergência: 6 meses do custo de vida essencial. */
export const emergencyTarget = (monthlyEssential: number, months = 6) => monthlyEssential * months;

/** Desafio das 52 semanas: semana n deposita n × base. */
export const challenge52Total = (done: number[], base: number) => done.reduce((a, w) => a + w * base, 0);

/** Regra dos 4% (FIRE): patrimônio necessário = gasto anual × 25. */
export const fireNumber = (monthlyExpense: number) => monthlyExpense * 12 * 25;

/** Meses até atingir uma meta com aportes mensais e juros compostos. */
export function monthsToGoal(target: number, current: number, monthly: number, annualRate: number) {
  const i = Math.pow(1 + annualRate, 1 / 12) - 1;
  let v = current;
  for (let n = 0; n < 1200; n++) { if (v >= target) return n; v = v * (1 + i) + monthly; }
  return Infinity;
}
