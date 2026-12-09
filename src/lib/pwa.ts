// Única entrada de registro do service worker: nunca registra no editor/preview do Lovable.
const PREVIEW_LABEL = /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/;

function refused(): boolean {
  if (!import.meta.env.PROD) return true;
  try { if (window.self !== window.top) return true; } catch { return true; }
  const h = window.location.hostname.toLowerCase();
  const label = h.split(".")[0] ?? "";
  if ([".lovable.app", ".gpt-eng.com", ".gptengineer.run"].some((d) => h.endsWith(d))) {
    if (PREVIEW_LABEL.test(label) || /^project--.+-dev$/.test(label)) return true;
  }
  if (["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some((d) => h === d || h.endsWith("." + d))) return true;
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  return false;
}

async function unregisterAppSw() {
  const regs = await navigator.serviceWorker.getRegistrations();
  await Promise.allSettled(
    regs.filter((r) => (r.active ?? r.installing ?? r.waiting)?.scriptURL.endsWith("/sw.js")).map((r) => r.unregister()),
  );
}

export async function setupServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (refused()) { await unregisterAppSw().catch(() => {}); return; }
  try {
    const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
    // Guarda a página atual para abrir sem internet já na primeira visita.
    const cache = await caches.open(`workbox-runtime-${reg.scope}`);
    if (!(await cache.match(location.pathname))) await cache.add(location.pathname);
  } catch { /* ignora */ }
}
