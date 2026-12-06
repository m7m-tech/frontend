import { io } from "socket.io-client";
import { API_BASE_URL, refreshSession, tokenStore } from "../api/axios";

// Live driver positions over Socket.IO (backend guide "الويب سوكت"):
//   SMALL_BUSINESS → /business-tracking: drivers carrying this store's orders
//                    while IN_TRANSIT, with their orderIds and road routes.
//   FLEET_OWNER    → /fleet-tracking: every tracking-enabled driver of the
//                    company (positions only, no orders or routes).
// Receive-only: the page never emits. The server picks the room from the
// access token, sent as auth.token on every (re)connect.
export const LIVE_CHANNELS = { business: "/business-tracking", fleet: "/fleet-tracking" };

const RETRY_MS = 5000;
const IDLE_CLOSE_MS = 8000; // keep the socket briefly between pages

const channels = new Map();

const toMs = (t) => {
  if (t == null) return null;
  const n = typeof t === "number" ? t : Date.parse(t);
  if (!Number.isFinite(n)) return null;
  return n < 1e12 ? n * 1000 : n; // seconds → ms
};

const normalize = (d) => {
  const loc = d?.location;
  const lat = Number(loc?.lat ?? loc?.latitude);
  const lng = Number(loc?.lng ?? loc?.longitude);
  return {
    driverId: String(d?.driverId ?? ""),
    status: d?.status || "LIVE",
    lastSeenAt: toMs(d?.lastSeenAt ?? loc?.receivedAt ?? loc?.fixAt),
    location: Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, heading: loc.heading ?? null, speed: loc.speed ?? null } : null,
    orderIds: Array.isArray(d?.orderIds) ? d.orderIds.map(String) : undefined,
    routes: Array.isArray(d?.routes) ? d.routes : undefined,
  };
};

const merge = (prev, next) => {
  const out = { ...(prev || {}) };
  for (const [k, v] of Object.entries(next)) if (v !== undefined && v !== null) out[k] = v;
  return out;
};

const createChannel = (name) => {
  const ch = {
    name,
    socket: null,
    refs: 0,
    idleTimer: null,
    retryTimer: null,
    refreshedOnce: false,
    listeners: new Set(),
    events: new Set(),
    // phase: connecting | live | denied | busy | error
    state: { phase: "connecting", drivers: {}, offsetMs: 0, error: null },
  };

  const set = (patch) => {
    ch.state = { ...ch.state, ...patch };
    ch.listeners.forEach((fn) => fn());
  };
  const setDriver = (id, fn) => {
    const drivers = { ...ch.state.drivers };
    const next = fn(drivers[id]);
    if (next) drivers[id] = next;
    else delete drivers[id];
    set({ drivers });
  };
  const notify = (type, payload) => ch.events.forEach((fn) => fn(type, payload));

  const retry = (ms = RETRY_MS) => {
    clearTimeout(ch.retryTimer);
    ch.retryTimer = setTimeout(() => ch.socket && !ch.socket.connected && ch.socket.connect(), ms);
  };

  const socket = io(`${API_BASE_URL}${LIVE_CHANNELS[name]}`, {
    path: "/socket.io",
    transports: ["websocket", "polling"],
    autoConnect: false,
    auth: (cb) => cb({ token: tokenStore.access }), // re-read on every reconnect
  });
  ch.socket = socket;

  socket.on("connect", () => set({ phase: "live", error: null }));
  socket.on("snapshot", (s) => {
    // A snapshot is the whole state: replace, never merge.
    const drivers = {};
    (s?.drivers || []).forEach((d) => {
      const n = normalize(d);
      if (n.driverId) drivers[n.driverId] = n;
    });
    ch.refreshedOnce = false;
    set({ phase: "live", drivers, offsetMs: s?.serverTime ? toMs(s.serverTime) - Date.now() : 0 });
    notify("snapshot");
  });
  socket.on("driver:location", (e) => {
    const n = normalize(e);
    if (!n.driverId) return;
    setDriver(n.driverId, (d) => merge(d, { ...n, status: "LIVE" }));
  });
  socket.on("driver:added", (e) => {
    const n = normalize(e?.driver);
    if (!n.driverId) return;
    setDriver(n.driverId, (d) => merge(d, n));
    notify("orders", n);
  });
  socket.on("driver:orders", (e) => {
    const id = String(e?.driverId ?? "");
    if (!id) return;
    setDriver(id, (d) => merge(d || { driverId: id }, { orderIds: (e.orderIds || []).map(String), routes: e.routes || [] }));
    notify("orders", e);
  });
  socket.on("driver:stale", (e) => {
    const id = String(e?.driverId ?? "");
    setDriver(id, (d) => (d ? { ...d, status: "STALE", lastSeenAt: toMs(e.lastSeenAt) ?? d.lastSeenAt } : d));
  });
  socket.on("driver:offline", (e) => setDriver(String(e?.driverId ?? ""), () => null));
  socket.on("driver:removed", (e) => {
    setDriver(String(e?.driverId ?? ""), () => null);
    notify("orders", e);
  });

  socket.on("tracking:closing", async ({ code } = {}) => {
    if (code === "TOKEN_EXPIRED" || (code === "NOT_AUTHORIZED" && !ch.refreshedOnce)) {
      // An expired (or just rotated) token: renew it once, then reconnect.
      ch.refreshedOnce = true;
      if (await refreshSession()) return retry(300);
    }
    if (code === "NOT_AUTHORIZED") return set({ phase: "denied", drivers: {}, error: code });
    if (code === "TOO_MANY_CONNECTIONS") return set({ phase: "busy", error: code });
    set({ phase: "connecting" });
    retry(code === "AUTH_UNAVAILABLE" ? 8000 : RETRY_MS);
  });
  socket.on("disconnect", (reason) => {
    if (ch.state.phase === "live") set({ phase: "connecting" });
    // A server-side close doesn't reconnect by itself; tracking:closing
    // normally handles it, this covers a close without that event.
    if (reason === "io server disconnect" && !["denied", "busy"].includes(ch.state.phase)) retry(RETRY_MS * 2);
  });
  socket.on("connect_error", (err) => {
    set({ phase: "error", error: err?.message || "connect_error" });
    if (!socket.active) retry(RETRY_MS * 2);
  });

  return ch;
};

const channel = (name) => {
  if (!channels.has(name)) channels.set(name, createChannel(name));
  return channels.get(name);
};

/** Holds the channel open while at least one page uses it. */
export const retainChannel = (name) => {
  const ch = channel(name);
  ch.refs += 1;
  clearTimeout(ch.idleTimer);
  if (!ch.socket.connected && ch.state.phase !== "denied") {
    ch.state = { ...ch.state, phase: "connecting" };
    ch.socket.connect();
  }
  return () => {
    ch.refs -= 1;
    if (ch.refs > 0) return;
    ch.idleTimer = setTimeout(() => {
      if (ch.refs > 0) return;
      clearTimeout(ch.retryTimer);
      ch.socket.disconnect();
      ch.state = { phase: "connecting", drivers: {}, offsetMs: 0, error: null };
    }, IDLE_CLOSE_MS);
  };
};

export const subscribeChannel = (name, fn) => {
  const ch = channel(name);
  ch.listeners.add(fn);
  return () => ch.listeners.delete(fn);
};

export const channelState = (name) => channel(name).state;

/** Order-level events (a driver started, delivered, or the route changed). */
export const onChannelEvent = (name, fn) => {
  const ch = channel(name);
  ch.events.add(fn);
  return () => ch.events.delete(fn);
};

/** Drop every connection (sign-out). */
export const closeAllChannels = () => {
  for (const ch of channels.values()) {
    clearTimeout(ch.idleTimer);
    clearTimeout(ch.retryTimer);
    ch.socket.disconnect();
  }
  channels.clear();
};
