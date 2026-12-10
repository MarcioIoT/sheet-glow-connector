import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { appendTx, checkSheet, deleteTx, updateTx, readTxs } from "./sheets.server";

export const sheetField = z.string().regex(/^[A-Za-z0-9_-]{0,100}$/).default("");

const txSchema = z.object({
  sheet: sheetField,
  id: z.string().min(1).max(40),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  type: z.enum(["ganho", "fixa", "variavel"]),
  category: z.string().max(80),
  description: z.string().max(200),
  amount: z.number().finite(),
  payment: z.string().max(40),
  essential: z.boolean().nullable(),
});

export const listSheetTxs = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ sheet: sheetField }).parse(d ?? {}))
  .handler(async ({ data }) => {
  try { return { txs: await readTxs(data.sheet), error: null as string | null }; }
  catch (e) { console.error(e); return { txs: [], error: "Não foi possível ler a planilha" }; }
});

export const addSheetTx = createServerFn({ method: "POST" })
  .inputValidator((d) => txSchema.parse(d))
  .handler(async ({ data }) => { const { sheet, ...tx } = data; await appendTx(sheet, tx); return { ok: true }; });

export const removeSheetTx = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ sheet: sheetField, id: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => { await deleteTx(data.sheet, data.id); return { ok: true }; });

export const updateSheetTx = createServerFn({ method: "POST" })
  .inputValidator((d) => txSchema.parse(d))
  .handler(async ({ data }) => { const { sheet, ...tx } = data; await updateTx(sheet, tx); return { ok: true }; });

export const testSheet = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ sheet: z.string().regex(/^[A-Za-z0-9_-]{20,100}$/) }).parse(d))
  .handler(async ({ data }) => ({ error: await checkSheet(data.sheet) }));
