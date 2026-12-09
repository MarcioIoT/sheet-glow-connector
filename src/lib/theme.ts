/** Temas visuais do app: só trocam as variáveis de cor em <html data-theme>, nunca a lógica. */
export const THEMES = [
  { id: "classico", label: "Clássico", desc: "O visual original do fluxo", colors: ["#0d1f17", "#d4f25a", "#f08a4b"] },
  { id: "obsidian", label: "OLED Obsidian", desc: "Preto absoluto e verde esmeralda", colors: ["#000000", "#2fe39a", "#5b8cff"] },
  { id: "nubank", label: "Roxo Neon", desc: "Carvão com destaques em roxo", colors: ["#120d1c", "#b57bff", "#ff6fae"] },
  { id: "glass", label: "Apple Glass", desc: "Minimalista com vidro fosco", colors: ["#17181c", "#f2f2f5", "#0a84ff"] },
] as const;
export type ThemeId = (typeof THEMES)[number]["id"];
export const THEME_KEY = "fluxo.theme";

export function loadTheme(): ThemeId {
  const v = typeof localStorage === "undefined" ? null : localStorage.getItem(THEME_KEY);
  return THEMES.some((t) => t.id === v) ? (v as ThemeId) : "classico";
}

export function applyTheme(id: ThemeId) {
  document.documentElement.dataset["theme"] = id;
  localStorage.setItem(THEME_KEY, id);
  const bg = getComputedStyle(document.body).backgroundColor;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
}

/** Roda antes de a página aparecer, para não piscar o tema clássico. */
export const THEME_BOOT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t)document.documentElement.dataset.theme=t}catch(e){}`;
