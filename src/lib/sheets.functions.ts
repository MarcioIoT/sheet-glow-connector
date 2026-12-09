import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { appendTx, deleteTx, updateTx, readTxs } from "./sheets.server";

const txSchema = z.object({
  id: z.string().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(["ganho", "fixa", "variavel"]),
  category: z.string().max(80),
  description: z.string().max(200),
  amount: z.number().finite(),
  payment: z.string().max(40),
  essential: z.boolean().nullable(),
});

export const listSheetTxs = createServerFn({ method: "GET" }).handler(async () => {
  try { return { txs: await readTxs(), error: null as string | null }; }
  catch (e) { console.error(e); return { txs: [], error: "Não foi possível ler a planilha" }; }
});

export const addSheetTx = createServerFn({ method: "POST" })
  .inputValidator((d) => txSchema.parse(d))
  .handler(async ({ data }) => { await appendTx(data); return { ok: true }; });

export const removeSheetTx = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => { await deleteTx(data.id); return { ok: true }; });

export const updateSheetTx = createServerFn({ method: "POST" })
  .inputValidator((d) => txSchema.parse(d))
  .handler(async ({ data }) => { await updateTx(data); return { ok: true }; });
