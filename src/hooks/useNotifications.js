import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useOrders } from "./useOrders";
import { WA_STATE } from "../services/whatsappService";
import { onForegroundMessage } from "../config/messaging";
import { isFailed } from "../utils/orderStatus";
import { formatTime } from "../utils/format";
import { invalidate } from "./useResource";
import { readNotificationPrefs } from "../utils/notificationPrefs";

// The API has no notifications endpoint, so the list is built from what the
// backend already reports: each order's current status (with its timestamp),
// the WhatsApp connection, and web-push messages received via FCM. Read state
// is remembered per user on this device.

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_PUSH = 50;

const MAX_READ = 1000;

// Keyed by email: it's the one field present in every user object we get —
// the login response, Google sign-in and GET /auth/me — while the id can be
// missing right after login and only appear once /auth/me answers. (Keying by
// `id || email` made the key change mid-session, so a later login read a
// different list and everything showed as unread again.)
const identity = (user) => (user?.email ? String(user.email).trim().toLowerCase() : user?.id ? String(user.id) : null);
const storageKey = (kind, who) => `routex-notif-${kind}:${who}`;

/** Read ids for this person, merged with what older builds stored under the user id. */
const loadRead = (who, user) => {
  const ids = new Set(readJson(storageKey("read", who), []));
  if (user?.id && String(user.id) !== who) readJson(storageKey("read", user.id), []).forEach((id) => ids.add(id));
  return ids;
};
const saveRead = (who, ids) => {
  // Newest last; capped so storage can't grow forever. Ids aren't pruned
  // against the current list — that list can be partial (orders still
  // loading, filtered by prefs) and pruning wiped read state.
  if (who) writeJson(storageKey("read", who), [...ids].slice(-MAX_READ));
};
const readJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
};

const place = (o) => o.region || o.address?.split(",")[0] || null;

/** One notification for an order's latest status, or null. */
// `fleet`: a delivery company reads the same orders from the other side —
// pickups are from a business, and new orders come from businesses.
const fromOrder = (o, fleet = false) => {
  const base = { orderId: o.id, link: fleet ? `/fleet/orders/${o.id}` : `/orders/${o.id}` };
  const from = fleet ? `from ${o.storeName || "the business"}` : "from your shop";
  if (o.status === "DELIVERED") {
    return {
      ...base,
      kind: "delivered",
      pref: "delivered",
      title: `${o.reference} was delivered`,
      detail: [o.customerName && `Handed to ${o.customerName}`, o.partnerName].filter(Boolean).join(" · ") || "Delivered to the customer",
      at: o.deliveredAt || o.updatedAt,
    };
  }
  if (o.status === "IN_TRANSIT") {
    const where = place(o);
    return {
      ...base,
      kind: "on_the_way",
      pref: "on_the_way",
      title: `${o.reference} is on the way`,
      detail: o.eta ? `Expected${where ? ` at ${where}` : ""} around ${formatTime(o.eta)}` : where ? `Heading to ${where}` : "Out for delivery",
      at: o.pickedUpAt || o.updatedAt,
    };
  }
  if (o.status === "ASSIGNED") {
    return {
      ...base,
      kind: "assigned",
      pref: "picked_up",
      title: `${o.reference} has a driver`,
      detail: o.driverName ? `${o.driverName} will pick it up ${from}` : `A driver will pick it up ${from}`,
      at: o.assignedAt || o.updatedAt,
    };
  }
  if (isFailed(o)) {
    return {
      ...base,
      kind: "failed",
      pref: "failed",
      problem: true,
      title: `Couldn't deliver ${o.reference}`,
      detail: o.reason || [o.customerName, place(o)].filter(Boolean).join(" · ") || "The delivery attempt failed",
      at: o.updatedAt,
    };
  }
  if (o.status === "NEEDS_REVIEW") {
    return {
      ...base,
      kind: "review",
      pref: "failed",
      problem: true,
      title: `${o.reference} needs a look`,
      detail: o.reason || "Some details are missing before it can be delivered",
      at: o.updatedAt || o.createdAt,
    };
  }
  if (o.status === "CANCELLED") {
    return {
      ...base,
      kind: "cancelled",
      pref: null,
      title: fleet ? `${o.reference} was cancelled` : `You cancelled ${o.reference}`,
      detail: [o.customerName, o.reason].filter(Boolean).join(" · ") || "Cancelled before pickup",
      at: o.cancelledAt || o.updatedAt,
    };
  }
  if (fleet && o.status === "PENDING") {
    return {
      ...base,
      kind: "assigned",
      pref: null,
      title: `New order ${o.reference}${o.storeName ? ` from ${o.storeName}` : ""}`,
      detail: [o.customerName, place(o)].filter(Boolean).join(" · ") || "Waiting for a driver",
      at: o.createdAt,
    };
  }
  if (o.status === "PENDING" && o.source === "WHATSAPP") {
    return {
      ...base,
      kind: "whatsapp_order",
      pref: "whatsapp_order",
      title: `New WhatsApp order ${o.reference}`,
      detail: [o.customerName, place(o)].filter(Boolean).join(" · ") || "Created from a WhatsApp chat",
      at: o.createdAt,
    };
  }
  return null;
};

const fromPush = (payload) => {
  const n = payload?.notification || {};
  const d = payload?.data || {};
  return {
    id: `push:${payload?.messageId || d.id || Date.now()}`,
    kind: "push",
    pref: null,
    problem: d.problem === "true" || d.severity === "high",
    title: n.title || d.title || "RouteX",
    detail: n.body || d.body || "",
    link: d.link || d.url || (d.orderId ? `/orders/${d.orderId}` : null),
    at: d.at || new Date().toISOString(),
  };
};

export default function useNotifications({ whatsappState, enabled = true, linkOrders = true, fleet = false } = {}) {
  const { user } = useAuth();
  const { orders } = useOrders();
  const who = identity(user);
  const [readIds, setReadIds] = useState(() => (who ? loadRead(who, user) : new Set()));
  const [pushed, setPushed] = useState(() => (who ? readJson(storageKey("push", who), []) : []));

  // The signed-in person can change while this hook stays mounted (sign-out,
  // another account). Reload their saved state instead of keeping the
  // previous one. A null identity (mid sign-out) keeps the current state and
  // writes nothing.
  const [loadedFor, setLoadedFor] = useState(who);
  if (who && who !== loadedFor) {
    setLoadedFor(who);
    setReadIds(loadRead(who, user));
    setPushed(readJson(storageKey("push", who), []));
  }
  const [prefs, setPrefs] = useState(readNotificationPrefs);

  useEffect(() => {
    const onPrefs = () => setPrefs(readNotificationPrefs());
    window.addEventListener("routex-prefs", onPrefs);
    return () => window.removeEventListener("routex-prefs", onPrefs);
  }, []);

  // Web push: foreground messages + background ones relayed by the SW.
  useEffect(() => {
    if (!enabled) return undefined;
    const add = (payload) => {
      // A push usually means an order moved: re-read the orders on screen now
      // instead of waiting for the next timed refresh.
      invalidate("order");
      setPushed((list) => {
        const next = [fromPush(payload), ...list].slice(0, MAX_PUSH);
        if (who) writeJson(storageKey("push", who), next);
        return next;
      });
    };
    let unsubscribe = () => {};
    onForegroundMessage(add).then((fn) => (unsubscribe = fn));
    const onSw = (e) => e.data?.type === "routex-push" && add(e.data.payload);
    navigator.serviceWorker?.addEventListener("message", onSw);
    return () => {
      unsubscribe();
      navigator.serviceWorker?.removeEventListener("message", onSw);
    };
  }, [enabled, who]);

  const items = useMemo(() => {
    const cutoff = Date.now() - WINDOW_MS;
    const list = [];
    if (whatsappState === WA_STATE.DISCONNECTED || whatsappState === WA_STATE.NOT_CONFIGURED) {
      list.push({
        id: `whatsapp:${whatsappState}`,
        kind: "whatsapp",
        problem: true,
        title: whatsappState === WA_STATE.NOT_CONFIGURED ? "WhatsApp isn't connected" : "WhatsApp disconnected",
        detail: "Orders from WhatsApp chats can't reach RouteX until you link your number again.",
        link: "/whatsapp-setup",
        at: new Date().toISOString(),
      });
    }
    for (const o of orders) {
      const n = fromOrder(o, fleet);
      if (!n || !n.at || new Date(n.at).getTime() < cutoff) continue;
      if (n.pref && prefs.inApp[n.pref] === false) continue;
      list.push({ ...n, id: `order:${o.id}:${o.status}`, link: linkOrders ? n.link : null });
    }
    list.push(...pushed);
    return list
      .map((n) => ({ ...n, read: readIds.has(n.id) }))
      .sort((a, b) => new Date(b.at) - new Date(a.at));
  }, [orders, pushed, readIds, whatsappState, prefs, linkOrders, fleet]);

  const markRead = useCallback(
    (id) =>
      setReadIds((prev) => {
        if (prev.has(id)) return prev;
        const next = new Set(prev).add(id);
        saveRead(who, next);
        return next;
      }),
    [who]
  );

  // Adds to what's already read (never replaces), so ids that aren't in the
  // current list keep their state.
  const markAllRead = useCallback(
    () =>
      setReadIds((prev) => {
        const next = new Set(prev);
        items.forEach((n) => next.add(n.id));
        saveRead(who, next);
        return next;
      }),
    [items, who]
  );

  const unread = items.filter((n) => !n.read).length;
  return { items, unread, markRead, markAllRead };
}
