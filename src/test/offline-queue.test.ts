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
