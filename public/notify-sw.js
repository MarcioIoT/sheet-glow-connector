// Importado pelo service worker: ao tocar no lembrete, abre o fluxo pronto para lançar.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/?novo=1";
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if ("focus" in c) { c.postMessage({ type: "fluxo-new-entry" }); return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});
