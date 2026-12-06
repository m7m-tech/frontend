import api from "../api/axios";
import { unwrap } from "../api/envelope";
import { extractCoords, readRoute } from "../utils/geo";

// Postman "9. Batches" (store side). Several orders go to one driver as a
// single offer: the driver accepts or declines all of them together.
//   POST  /batches              { driverId, orderIds[1..25] } → batch + route (OFFERED)
//   GET   /batches/:id          batch + orders
//   PATCH /batches/:id/cancel   allowed while OFFERED / ACCEPTED
// The driver side (mine / accept / reject / start) lives in the mobile app.
export const BATCH_MAX = 25;
export const BATCH_OPEN = ["OFFERED", "ACCEPTED"];

const toMs = (t) => {
  const n = typeof t === "number" ? t : Date.parse(t);
  return Number.isFinite(n) ? (n < 1e12 ? n * 1000 : n) : null;
};

export const normalizeRoute = (r) => {
  if (!r) return null;
  const stops = (r.stops || []).map((s) => ({
    type: s?.type || null,
    seq: s?.stopSequence ?? null,
    orderId: s?.orderId ? String(s.orderId) : null,
    coords: extractCoords(s?.location),
    eta: toMs(s?.estimatedArrival),
  }));
  return {
    distanceM: Number.isFinite(r.totalDistanceMeters) ? r.totalDistanceMeters : null,
    durationSec: Number.isFinite(r.totalDurationSeconds) ? r.totalDurationSeconds : null,
    path: readRoute(r.geometry),
    start: stops.find((s) => s.type === "ROUTE_START")?.coords || null,
    stops: stops.filter((s) => s.type !== "ROUTE_START" && s.coords).sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0)),
  };
};

export const normalizeBatch = (b) => ({
  id: b?.id ? String(b.id) : null,
  status: (b?.status || "").toUpperCase() || null,
  driverId: b?.driverId || null,
  orderIds: (b?.orderIds || (b?.orders || []).map((o) => o.id) || []).map(String),
  route: normalizeRoute(b?.route),
  rejectReason: b?.rejectReason || null,
  createdAt: b?.createdAt || null,
  respondedAt: b?.respondedAt || null,
  startedAt: b?.startedAt || null,
});

export const createBatch = async ({ driverId, orderIds }) => {
  const { data } = await api.post("/batches", { driverId, orderIds });
  return normalizeBatch(unwrap(data));
};

export const getBatch = async (batchId) => {
  const { data } = await api.get(`/batches/${batchId}`);
  return normalizeBatch(unwrap(data));
};

export const cancelBatch = async (batchId) => {
  const { data } = await api.patch(`/batches/${batchId}/cancel`);
  return normalizeBatch(unwrap(data));
};

// Error codes from the backend guide, in words a shop owner can act on.
const CODES = {
  ORDERS_MISSING_COORDINATES: "One of these orders has no location on the map. Fix its address (or drop a pin), then try again.",
  DRIVER_NOT_ELIGIBLE: "This driver can't take orders right now. Pick another driver.",
  ORDER_NOT_FOUND: "One of these orders no longer exists.",
  ORDERS_NOT_BATCHABLE: "One of these orders isn't waiting anymore, already has a driver, or is in another batch. Refresh and try again.",
  BATCH_STATE: "The driver already answered this batch, so it can't be changed now.",
  ORDER_IN_BATCH: "This order is part of a batch. Cancel the batch instead.",
  BATCH_NOT_FOUND: "This batch no longer exists.",
};

export const batchErrorMessage = (err) => {
  const d = err?.data || {};
  const code = d.code || d.error?.code || d.errorCode || Object.keys(CODES).find((c) => JSON.stringify(d).includes(c));
  if (CODES[code]) return CODES[code];
  if (err?.status === 502) return "RouteX couldn't work out the route right now. Try again in a minute.";
  return err?.message || "Something went wrong. Please try again.";
};

// ---- Which batch an order is in -------------------------------------------
// The store has no "list my batches" endpoint, so the batches this browser
// created are remembered (order → batch) to find them again from an order.
const KEY = "routex-batches";
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    return {};
  }
};

export const rememberBatch = (batch, { driverName } = {}) => {
  if (!batch?.id) return;
  const all = read();
  const cutoff = Date.now() - 14 * 86400000;
  for (const [id, b] of Object.entries(all)) if ((b.at || 0) < cutoff) delete all[id];
  all[batch.id] = { orderIds: batch.orderIds, driverName: driverName || null, at: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* storage full or blocked: the order page just won't find the batch */
  }
};

/** The newest remembered batch holding this order, as { id, driverName, count }. */
export const rememberedBatchFor = (orderId) => {
  const hit = Object.entries(read())
    .filter(([, b]) => (b.orderIds || []).includes(String(orderId)))
    .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))[0];
  return hit ? { id: hit[0], driverName: hit[1].driverName, count: hit[1].orderIds.length } : null;
};
