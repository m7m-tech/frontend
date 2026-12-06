/* RouteX web push service worker (Firebase Cloud Messaging).
 * Keep the SDK version in step with the `firebase` package in package.json.
 * The config values are public web config, not secrets. */
importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyAqU-oJxYFGMfrqnFrD-ZLH3FM4QwCfjAk",
  authDomain: "route-x-edb69.firebaseapp.com",
  projectId: "route-x-edb69",
  storageBucket: "route-x-edb69.firebasestorage.app",
  messagingSenderId: "1033509692006",
  appId: "1:1033509692006:web:6601dc4f53e36a636443a7",
});

const messaging = firebase.messaging();

// Hand every background message to open RouteX tabs so the in-app
// notification bell lists it too.
const forwardToClients = async (payload) => {
  const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  clients.forEach((client) => client.postMessage({ type: "routex-push", payload }));
};

messaging.onBackgroundMessage((payload) => {
  forwardToClients(payload);
  // Messages with a `notification` block are displayed by the SDK itself;
  // data-only messages are shown here.
  if (payload.notification) return;
  const data = payload.data || {};
  self.registration.showNotification(data.title || "RouteX", {
    body: data.body || "",
    icon: "/favicon.svg",
    data: { link: data.link || data.url || "/" },
  });
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data?.link || event.notification.data?.FCM_MSG?.data?.link || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((c) => new URL(c.url).origin === self.location.origin);
      if (existing) {
        existing.focus();
        return existing.navigate ? existing.navigate(link) : undefined;
      }
      return self.clients.openWindow(link);
    })
  );
});
