import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { channelState, onChannelEvent, retainChannel, subscribeChannel } from "../services/liveTracking";
import { extractCoords, readRoute, snapToRoute, splitRoute } from "../utils/geo";
import { invalidate } from "./useResource";

const IDLE = { phase: "off", drivers: {}, offsetMs: 0, error: null };

/** Live state of one channel ("business" | "fleet"), connected while enabled. */
export function useLiveChannel(name, enabled = true) {
  useEffect(() => (enabled ? retainChannel(name) : undefined), [name, enabled]);
  const subscribe = useCallback((cb) => (enabled ? subscribeChannel(name, cb) : () => {}), [name, enabled]);
  const read = useCallback(() => (enabled ? channelState(name) : IDLE), [name, enabled]);
  return useSyncExternalStore(subscribe, read);
}

/** Ticks so "seen 20 s ago" style labels stay current. */
export const useTick = (active, every = 5000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [active, every]);
  return now;
};

const toMs = (t) => {
  const n = typeof t === "number" ? t : Date.parse(t);
  return Number.isFinite(n) ? (n < 1e12 ? n * 1000 : n) : null;
};

const STOP_SERVICE_SEC = 90; // the backend adds 90 s per stop to arrival times

/**
 * Everything the map needs about one driver's run, from the live payload:
 * the road route split where the driver is (driven / still to drive), each
 * stop with whether it's delivered, and — for `orderId` — the road distance
 * and time still to go. Only measures along the backend's route.
 */
export const describeRun = (driver, orderId, now = Date.now()) => {
  if (!driver?.location) return null;
  const routes = driver.routes || [];
  const route = routes.find((r) => (r?.stops || []).some((s) => String(s.orderId) === String(orderId))) || routes[0] || null;
  const path = route ? readRoute(route.geometry) : null;
  const split = path ? splitRoute(path, driver.location) : null;
  const carrying = new Set(driver.orderIds || []);

  const stops = (route?.stops || [])
    .filter((s) => s?.type !== "ROUTE_START" && s?.orderId)
    .map((s) => {
      const coords = extractCoords(s.location);
      const snap = path && coords ? snapToRoute(path, coords) : null;
      return {
        orderId: String(s.orderId),
        seq: s.stopSequence ?? null,
        coords,
        alongM: snap?.alongM ?? null,
        eta: toMs(s.estimatedArrival),
        delivered: carrying.size > 0 && !carrying.has(String(s.orderId)),
      };
    })
    .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
    .map((s, i) => ({ ...s, n: i + 1 })); // drop-off number on the map

  const mine = stops.find((s) => s.orderId === String(orderId)) || null;
  let distanceM = null;
  let etaSec = null;
  if (mine && split?.snap && mine.alongM != null) {
    distanceM = Math.max(0, mine.alongM - split.snap.alongM);
    const speed = route.totalDistanceMeters > 0 && route.totalDurationSeconds > 0 ? route.totalDistanceMeters / route.totalDurationSeconds : null;
    const before = stops.filter((s) => !s.delivered && s !== mine && s.alongM != null && s.alongM > split.snap.alongM && s.alongM < mine.alongM).length;
    if (speed) etaSec = distanceM / speed + before * STOP_SERVICE_SEC;
    else if (mine.eta && mine.eta > now) etaSec = (mine.eta - now) / 1000;
  }

  return {
    driver: { lat: driver.location.lat, lng: driver.location.lng, heading: driver.location.heading },
    status: driver.status,
    lastSeenAt: driver.lastSeenAt,
    path,
    traveled: split?.traveled || [],
    remaining: split?.remaining || path || [],
    stops,
    mine,
    distanceM,
    etaSec,
    totalM: route?.totalDistanceMeters ?? null,
  };
};

const LIVE_STATUSES = ["ASSIGNED", "IN_TRANSIT"];

/**
 * The live driver run for one store order. The store channel only shows a
 * driver once the order is IN_TRANSIT, so for an ASSIGNED order this waits
 * (and the order flips to "On the way" as soon as the driver starts).
 */
export function useOrderLive(order, enabled = true) {
  const on = Boolean(enabled && order && LIVE_STATUSES.includes(order.status));
  const live = useLiveChannel("business", on);
  const now = useTick(on, 5000);
  const orderId = order?.id;
  const run = useMemo(() => {
    if (!on) return null;
    const driver = Object.values(live.drivers).find((d) => (d.orderIds || []).includes(String(orderId)));
    return driver ? describeRun(driver, orderId) : null;
  }, [on, live.drivers, orderId]);
  return { phase: live.phase, run, now: now + (live.offsetMs || 0) };
}

/**
 * Store accounts: while any order is with a driver, keep the store channel
 * open and re-read orders the moment a driver starts, delivers or changes
 * route — no waiting for the next timed refresh.
 */
export function useBusinessLiveSync(enabled) {
  useLiveChannel("business", enabled);
  useEffect(() => {
    if (!enabled) return undefined;
    let last = 0;
    let timer = null;
    const off = onChannelEvent("business", (type) => {
      if (type !== "orders") return;
      clearTimeout(timer);
      const wait = Math.max(0, 3000 - (Date.now() - last));
      timer = setTimeout(() => {
        last = Date.now();
        invalidate("order");
      }, wait);
    });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [enabled]);
}
