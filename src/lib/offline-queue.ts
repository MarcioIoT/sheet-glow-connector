import type { Tx } from "./finance";

/** Alteração feita sem conexão, guardada até poder ser enviada à planilha. */
export type PendingOp = { kind: "add"; tx: Tx } | { kind: "update"; tx: Tx } | { kind: "remove"; id: string };

/** Enfileira uma operação; apagar um lançamento que ainda nem foi enviado simplesmente cancela o envio. */
export function enqueue(queue: PendingOp[], op: PendingOp): PendingOp[] {
  if (op.kind === "remove" && queue.some((q) => q.kind === "add" && q.tx.id === op.id)) {
    return queue.filter((q) => !(q.kind === "add" && q.tx.id === op.id));
  }
  if (op.kind === "update") {
    // Editar algo ainda não enviado só troca o que será enviado.
    if (queue.some((q) => q.kind === "add" && q.tx.id === op.tx.id)) return queue.map((q) => (q.kind === "add" && q.tx.id === op.tx.id ? { kind: "add", tx: op.tx } : q));
    return [...queue.filter((q) => !(q.kind === "update" && q.tx.id === op.tx.id)), op];
  }
  if (op.kind === "remove") queue = queue.filter((q) => !(q.kind === "update" && q.tx.id === op.id));
  return [...queue, op];
}

/** Aplica sobre os dados da planilha as alterações locais que ainda não chegaram lá. */
export function applyPending(sheet: Tx[], queue: PendingOp[]): Tx[] {
  let out = sheet;
  for (const op of queue) {
    if (op.kind === "add") { if (!out.some((t) => t.id === op.tx.id)) out = [op.tx, ...out]; }
    else if (op.kind === "update") out = out.map((t) => (t.id === op.tx.id ? op.tx : t));
    else out = out.filter((t) => t.id !== op.id);
  }
  return out;
}

/** Envia a fila em ordem; para no primeiro erro e devolve o que ainda falta enviar. */
export async function flushQueue(queue: PendingOp[], send: (op: PendingOp) => Promise<unknown>): Promise<PendingOp[]> {
  for (let i = 0; i < queue.length; i++) {
    try { await send(queue[i]!); } catch { return queue.slice(i); }
  }
  return [];
}
