import { FCM_VAPID_KEY, firebaseApp } from "./firebase";

// Web push via Firebase Cloud Messaging. The web token differs from the
// Android one; the backend stores each kind separately, and receives this one
// through the `fcmToken` field of login / register / Google auth.
const TOKEN_KEY = "routex-fcm-token";
const SW_URL = "/firebase-messaging-sw.js";

let messagingPromise = null;

// firebase/messaging is loaded on demand: it's only useful in browsers with
// service workers + Push, and keeps the auth screens' bundle lighter.
const loadMessaging = () => {
  if (!messagingPromise) {
    messagingPromise = import("firebase/messaging").then(async (mod) => {
      if (!(await mod.isSupported())) return null;
      return { mod, messaging: mod.getMessaging(firebaseApp) };
    });
    messagingPromise.catch(() => {
      messagingPromise = null;
    });
  }
  return messagingPromise;
};

export const pushSupported = () =>
  typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator && "PushManager" in window;

export const pushPermission = () => (pushSupported() ? Notification.permission : "unsupported");

export const getCachedFcmToken = () => {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
};

/**
 * Returns this browser's FCM token, or null when push is unavailable.
 * Only asks for notification permission when `prompt` is true — call that
 * from a user click, never on page load.
 */
export async function getFcmToken({ prompt = false } = {}) {
  if (!pushSupported()) return null;
  if (Notification.permission === "denied") return null;
  if (Notification.permission === "default") {
    if (!prompt) return null;
    if ((await Notification.requestPermission()) !== "granted") return null;
  }

  try {
    const loaded = await loadMessaging();
    if (!loaded) return null;
    const registration = await navigator.serviceWorker.register(SW_URL);
    const token = await loaded.mod.getToken(loaded.messaging, {
      vapidKey: FCM_VAPID_KEY,
      serviceWorkerRegistration: registration,
    });
    if (token) localStorage.setItem(TOKEN_KEY, token);
    return token || null;
  } catch (error) {
    console.warn("FCM token unavailable:", error);
    return null;
  }
}

/**
 * Best-effort token for an auth request: never prompts and never makes the
 * sign-in wait more than a moment.
 */
export async function fcmTokenForAuth() {
  if (pushPermission() !== "granted") return undefined;
  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), 2500));
  const token = await Promise.race([getFcmToken(), timeout]);
  return token || getCachedFcmToken() || undefined;
}

/** Subscribes to messages that arrive while a RouteX tab is in the foreground. */
export async function onForegroundMessage(handler) {
  const loaded = await loadMessaging().catch(() => null);
  if (!loaded) return () => {};
  return loaded.mod.onMessage(loaded.messaging, handler);
}

export const clearFcmToken = () => {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable */
  }
};
