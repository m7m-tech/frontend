// Notification preferences (Settings → Notifications). The API has no
// preferences endpoint, so they're stored on this device. The "In RouteX"
// column is applied to the in-app notifications list; email / WhatsApp
// delivery is decided by the backend and can't be changed from here yet.
const KEY = "routex-notification-prefs";

export const NOTIFICATION_EVENTS = [
  { key: "picked_up", title: "Order picked up", detail: "A driver collects an order from your shop", locked: true },
  { key: "on_the_way", title: "Out for delivery", detail: "An order is on the way to the customer" },
  { key: "delivered", title: "Delivered", detail: "An order reaches the customer" },
  { key: "failed", title: "Couldn't deliver", detail: "A delivery attempt fails" },
  { key: "whatsapp_order", title: "New order from WhatsApp", detail: "RouteX creates an order from a WhatsApp chat" },
  { key: "daily_summary", title: "Daily summary", detail: "Today's orders and deliveries at 21:00" },
];

const DEFAULTS = {
  inApp: { picked_up: true, on_the_way: true, delivered: true, failed: true, whatsapp_order: true, daily_summary: false },
  quietHours: { enabled: false, from: "22:00", to: "07:00" },
};

export const readNotificationPrefs = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "{}");
    return {
      inApp: { ...DEFAULTS.inApp, ...(saved.inApp || {}) },
      quietHours: { ...DEFAULTS.quietHours, ...(saved.quietHours || {}) },
    };
  } catch {
    return DEFAULTS;
  }
};

export const saveNotificationPrefs = (prefs) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
    window.dispatchEvent(new Event("routex-prefs"));
  } catch {
    /* storage unavailable */
  }
};
