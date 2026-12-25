// Shows talk reminders. Nothing is cached here: the site always loads fresh.
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // An empty push still has to show something, or the browser revokes the permission
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "Скоро доклад", {
      body: message.body || "Откройте программу конференции",
      icon: "/icon-192.png",
      tag: message.tag,
      data: { url: message.url || "/program" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/program", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      const open = tabs.find((tab) => tab.url === url.href);
      return open ? open.focus() : self.clients.openWindow(url.href);
    })
  );
});
