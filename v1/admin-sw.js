// Masaarna admin: shows new-order notifications (D-60). It stores nothing and does not touch other pages.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* empty */ }
  e.waitUntil(self.registration.showNotification(d.title || "Masaarna", { body: d.body || "", tag: d.tag || "order", renotify: true, requireInteraction: true, icon: "img/logo-192.png", badge: "img/logo-192.png", vibrate: [300, 120, 300, 120, 500], dir: d.dir || "auto", data: { url: d.url || "./ar/admin/#orders" } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close(); const url = new URL((e.notification.data || {}).url || "./ar/admin/#orders", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { const w = l.find((c) => c.url.includes("/admin/")); return w ? w.focus().then((c) => (c.navigate ? c.navigate(url) : c)).catch(() => self.clients.openWindow(url)) : self.clients.openWindow(url); }));
});
