// Menu order and hidden items chosen by the user; pure helpers so they are testable and SSR-safe.
export type NavPrefs = { order: string[]; hidden: string[] };

export const NAV_PREFS_KEY = "fluxo.nav.v1";

export function normalizeNav(prefs: Partial<NavPrefs> | null | undefined, keys: readonly string[]): NavPrefs {
  const saved = Array.isArray(prefs?.order) ? prefs.order.filter((k) => keys.includes(k)) : [];
  const order = [...new Set([...saved, ...keys])];
  let hidden = Array.isArray(prefs?.hidden) ? [...new Set(prefs.hidden.filter((k) => keys.includes(k)))] : [];
  if (hidden.length >= order.length) hidden = [];
  return { order, hidden };
}

export const visibleNav = (p: NavPrefs) => p.order.filter((k) => !p.hidden.includes(k));

/** Swaps the item with its nearest visible neighbour (dir -1 = before, 1 = after). */
export function moveNav(p: NavPrefs, key: string, dir: -1 | 1): NavPrefs {
  const vis = visibleNav(p);
  const other = vis[vis.indexOf(key) + dir];
  if (!vis.includes(key) || other === undefined) return p;
  const order = [...p.order];
  const a = order.indexOf(key);
  const b = order.indexOf(other);
  order[a] = other;
  order[b] = key;
  return { ...p, order };
}

/** The last visible item can never be hidden, so the menu is never empty. */
export function hideNav(p: NavPrefs, key: string): NavPrefs {
  if (p.hidden.includes(key) || visibleNav(p).length <= 1) return p;
  return { ...p, hidden: [...p.hidden, key] };
}

export const showNav = (p: NavPrefs, key: string): NavPrefs => ({ ...p, hidden: p.hidden.filter((k) => k !== key) });
