import { describe, expect, it } from "vitest";
import { applyPending, enqueue, flushQueue, type PendingOp } from "@/lib/offline-queue";
import type { Tx } from "@/lib/finance";

const tx = (id: string): Tx => ({ id, date: "2026-11-01", type: "variavel", category: "Mercado", description: "", amount: 10, payment: "Pix", essential: true });

describe("fila offline", () => {
  it("apagar um lançamento ainda não enviado cancela o envio", () => {
    const q = enqueue([{ kind: "add", tx: tx("L1") }], { kind: "remove", id: "L1" });
    expect(q).toEqual([]);
  });
  it("mantém alterações locais pendentes ao recarregar da planilha", () => {
    const q: PendingOp[] = [{ kind: "add", tx: tx("L2") }, { kind: "remove", id: "A" }];
    expect(applyPending([tx("A"), tx("B")], q).map((t) => t.id)).toEqual(["L2", "B"]);
  });
  it("para no primeiro erro e guarda o restante", async () => {
    const q: PendingOp[] = [{ kind: "add", tx: tx("1") }, { kind: "add", tx: tx("2") }, { kind: "add", tx: tx("3") }];
    const left = await flushQueue(q, async (op) => { if (op.kind === "add" && op.tx.id === "2") throw new Error("x"); });
    expect(left.map((o) => (o.kind === "add" ? o.tx.id : ""))).toEqual(["2", "3"]);
  });
});

describe("edição offline", () => {
  const tx = { id: "L1", date: "2026-12-01", type: "variavel" as const, category: "Lazer", description: "a", amount: 10, payment: "Pix", essential: true };
  it("editar algo ainda não enviado troca o que será enviado", () => {
    expect(enqueue([{ kind: "add", tx }], { kind: "update", tx: { ...tx, amount: 20 } })).toEqual([{ kind: "add", tx: { ...tx, amount: 20 } }]);
  });
  it("a edição pendente aparece sobre os dados da planilha", () => {
    expect(applyPending([tx], [{ kind: "update", tx: { ...tx, amount: 30 } }])[0]?.amount).toBe(30);
  });
});
