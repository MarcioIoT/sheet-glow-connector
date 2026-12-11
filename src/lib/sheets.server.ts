import type { Tx, TxType } from "./finance";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";
export const SPREADSHEET_ID = "1Eh6wsMNX9jeTITarHSQM0lPz2fM9TF9vWvbe1tvjUm8";
const TAB = "Lancamentos";
const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

const TYPE_FROM: Record<string, TxType> = { ganho: "ganho", "despesa fixa": "fixa", "despesa variável": "variavel", "despesa variavel": "variavel" };
const TYPE_TO: Record<TxType, string> = { ganho: "Ganho", fixa: "Despesa Fixa", variavel: "Despesa Variável" };

async function call(sheet: string, path: string, init?: RequestInit) {
  const lovable = process.env["LOVABLE_API_KEY"];
  const key = process.env["GOOGLE_SHEETS_API_KEY"];
  if (!lovable || !key) throw new Error("Conexão com o Google Planilhas não configurada");
  const res = await fetch(`${GATEWAY_URL}/spreadsheets/${sheet || SPREADSHEET_ID}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": key, "Content-Type": "application/json" },
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Sheets request failed [${res.status}]: ${body}`);
    throw new Error(`Falha ao acessar a planilha [${res.status}]`);
  }
  return res.json() as Promise<Record<string, unknown>>;
}

function normDate(v: unknown): string {
  const s = String(v ?? "").trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]!.padStart(2, "0")}-${m[1]!.padStart(2, "0")}`;
  return s;
}

export function rowToTx(r: unknown[]): Tx | null {
  const id = String(r[0] ?? "").trim();
  const type = TYPE_FROM[String(r[4] ?? "").trim().toLowerCase()];
  const amount = typeof r[7] === "number" ? r[7] : parseFloat(String(r[7] ?? "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", "."));
  const date = normDate(r[1]);
  if (!id || !type || !Number.isFinite(amount) || !/^\d{4}-\d{2}/.test(date)) return null;
  const cls = String(r[9] ?? "").trim().toLowerCase();
  return {
    id, date, type,
    category: String(r[5] ?? ""),
    description: String(r[6] ?? ""),
    amount,
    payment: String(r[8] ?? ""),
    essential: type === "ganho" ? null : cls === "essencial" ? true : cls ? false : null,
  };
}

export async function readTxs(sheet: string): Promise<Tx[]> {
  const d = await call(sheet, `/values/${TAB}!A2:J?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`);
  const rows = (d["values"] as unknown[][] | undefined) ?? [];
  return rows.map(rowToTx).filter((t): t is Tx => t !== null);
}

function txRow(t: Tx) {
  const [y, mo] = t.date.split("-");
  return [t.id, t.date, MONTHS[Number(mo) - 1] ?? "", Number(y), TYPE_TO[t.type], t.category, t.description, t.amount, t.payment,
    t.essential === null ? "" : t.essential ? "Essencial" : "Não Essencial"];
}

async function tabId(sheet: string) {
  const meta = await call(sheet, `?fields=sheets.properties(sheetId,title)`);
  const sheets = (meta["sheets"] as { properties: { sheetId: number; title: string } }[] | undefined) ?? [];
  return sheets.find((s) => s.properties.title === TAB)?.properties.sheetId;
}

/** Novo lançamento entra sempre na linha 2, logo abaixo do cabeçalho, herdando a formatação da linha de baixo. */
export async function appendTx(sheet: string, t: Tx) {
  const sheetId = await tabId(sheet);
  if (sheetId === undefined) throw new Error(`Aba ${TAB} não encontrada`);
  await call(sheet, `:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({ requests: [{ insertDimension: { range: { sheetId, dimension: "ROWS", startIndex: 1, endIndex: 2 }, inheritFromBefore: false } }] }),
  });
  await call(sheet, `/values/${TAB}!A2:J2?valueInputOption=USER_ENTERED`, { method: "PUT", body: JSON.stringify({ values: [txRow(t)] }) });
}

/** Reescreve a linha do lançamento pelo ID; se ele sumiu da planilha, volta a ser incluído. */
export async function updateTx(sheet: string, t: Tx) {
  const ids = await call(sheet, `/values/${TAB}!A:A`);
  const col = (ids["values"] as unknown[][] | undefined) ?? [];
  const idx = col.findIndex((r) => String(r[0] ?? "") === t.id);
  if (idx < 1) return appendTx(sheet, t);
  await call(sheet, `/values/${TAB}!A${idx + 1}:J${idx + 1}?valueInputOption=USER_ENTERED`, { method: "PUT", body: JSON.stringify({ values: [txRow(t)] }) });
}

export async function deleteTx(sheet: string, id: string) {
  const meta = await call(sheet, `?fields=sheets.properties(sheetId,title)`);
  const sheets = (meta["sheets"] as { properties: { sheetId: number; title: string } }[] | undefined) ?? [];
  const sheetId = sheets.find((s) => s.properties.title === TAB)?.properties.sheetId;
  const ids = await call(sheet, `/values/${TAB}!A:A`);
  const col = (ids["values"] as unknown[][] | undefined) ?? [];
  const idx = col.findIndex((r) => String(r[0] ?? "") === id);
  if (sheetId === undefined || idx < 1) return;
  await call(sheet, `:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({ requests: [{ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: idx, endIndex: idx + 1 } } }] }),
  });
}

export type Project = {
  row: number; id: string; name: string; category: string; target: number; saved: number;
  deadline: string; status: string; priority: string; notes: string;
};
const PTAB = "Metas_Projetos";
const num = (v: unknown) => (typeof v === "number" ? v : parseFloat(String(v ?? "").replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")) || 0);

export async function readProjects(sheet: string): Promise<{ projects: Project[]; freeRows: { row: number; id: string }[] }> {
  const d = await call(sheet, `/values/${PTAB}!A2:M?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`);
  const rows = (d["values"] as unknown[][] | undefined) ?? [];
  const projects: Project[] = [];
  const freeRows: { row: number; id: string }[] = [];
  rows.forEach((r, i) => {
    const id = String(r[0] ?? "").trim();
    const name = String(r[1] ?? "").trim();
    if (!id) return;
    if (!name) { freeRows.push({ row: i + 2, id }); return; }
    projects.push({ row: i + 2, id, name, category: String(r[2] ?? ""), target: num(r[3]), saved: num(r[4]),
      deadline: normDate(r[7]), status: String(r[10] ?? ""), priority: String(r[11] ?? ""), notes: String(r[12] ?? "") });
  });
  return { projects, freeRows };
}

const brDate = (iso: string) => { const [y, m, d] = iso.split("-"); return y && m && d ? `${d}/${m}/${y}` : iso; };

/** Escreve só as colunas digitadas; F, G, I e J ficam para as fórmulas da planilha ou são recalculadas no app. */
export async function writeProject(sheet: string, p: Omit<Project, "id">) {
  const remaining = Math.max(0, p.target - p.saved);
  const pct = p.target > 0 ? Math.min(1, p.saved / p.target) : 0;
  const now = new Date();
  const [y, m] = p.deadline.split("-").map(Number);
  const months = y && m ? Math.max(1, (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth())) : 1;
  await call(sheet, `/values:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({ valueInputOption: "USER_ENTERED", data: [
      { range: `${PTAB}!B${p.row}:E${p.row}`, values: [[p.name, p.category, p.target, p.saved]] },
      { range: `${PTAB}!F${p.row}:J${p.row}`, values: [[remaining, pct, p.deadline ? brDate(p.deadline) : "", months, remaining / months]] },
      { range: `${PTAB}!K${p.row}:M${p.row}`, values: [[p.status, p.priority, p.notes]] },
    ] }),
  });
}

export async function clearProject(sheet: string, row: number) {
  await call(sheet, `/values:batchClear`, { method: "POST", body: JSON.stringify({ ranges: [`${PTAB}!B${row}:M${row}`] }) });
}

/** Confere se a planilha existe, está acessível e tem as abas que o app usa. */
export async function checkSheet(sheet: string): Promise<string | null> {
  try {
    const meta = await call(sheet, `?fields=sheets.properties.title`);
    const titles = ((meta["sheets"] as { properties: { title: string } }[] | undefined) ?? []).map((x) => x.properties.title);
    const missing = [TAB, PTAB].filter((t) => !titles.includes(t));
    return missing.length ? `A planilha não tem a aba ${missing.join(" e ")}. Use o modelo do fluxo.` : null;
  } catch (e) {
    console.error(e);
    return "Não consegui abrir essa planilha. Confira o link e se ela está compartilhada como Editor para qualquer pessoa com o link.";
  }
}
