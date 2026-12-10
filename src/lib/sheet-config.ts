/** Planilha escolhida neste aparelho; vazio = planilha padrão do app. */
const KEY = "fluxo.sheet-id";

export function getSheetId(): string {
  return typeof localStorage === "undefined" ? "" : localStorage.getItem(KEY) ?? "";
}

/** Aceita o link completo do Google Planilhas ou só o ID. */
export function parseSheetId(input: string): string | null {
  const s = input.trim();
  const m = s.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,100})/);
  if (m) return m[1]!;
  return /^[A-Za-z0-9_-]{20,100}$/.test(s) ? s : null;
}

/** Troca a planilha e limpa a cópia local da anterior para não misturar dados. */
export function setSheetId(id: string) {
  if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY);
  localStorage.removeItem("fluxo.txs");
}
