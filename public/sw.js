// Shows alerts from background watching. It stores nothing and never touches page loads.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* an empty alert still has to show something */ }
  e.waitUntil(self.registration.showNotification(String(d.title || "GhostAi"), { body: String(d.body || "Open GhostAi to see what changed."), icon: "/icon-192.png", data: { url: String(d.url || "/app/agents") } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = new URL(e.notification.data?.url || "/app/agents", self.location.origin);
  if (u.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((w) => (w[0] ? w[0].focus().then((c) => c.navigate(u.href)).catch(() => self.clients.openWindow(u.href)) : self.clients.openWindow(u.href))));
});
