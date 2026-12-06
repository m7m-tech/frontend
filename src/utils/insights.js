import { isFailed } from "./orderStatus";

// Every number on Home and Insights is computed from the real order list.
// Metrics the API doesn't report (e.g. first-try delivery) come back as null
// and are shown as "—" rather than estimated.

const DAY = 24 * 60 * 60 * 1000;

export const startOfDay = (d = new Date()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/** Current period = the last `days` days including today; previous = the `days` before it. */
export const periods = (days, now = new Date()) => {
  const end = new Date(startOfDay(now).getTime() + DAY);
  const start = new Date(end.getTime() - days * DAY);
  const prevStart = new Date(start.getTime() - days * DAY);
  return { start, end, prevStart, prevEnd: start };
};

const ts = (v) => (v ? new Date(v).getTime() : NaN);
export const within = (value, from, to) => {
  const t = ts(value);
  return t >= from.getTime() && t < to.getTime();
};

export const deliveredAt = (o) => (o.status === "DELIVERED" ? o.deliveredAt || o.updatedAt : null);

/** Per-day counts for `days` days starting at `from`. */
export const dailyCounts = (orders, from, days, dateOf) => {
  const counts = Array(days).fill(0);
  for (const o of orders) {
    const t = ts(dateOf(o));
    if (Number.isNaN(t)) continue;
    const idx = Math.floor((t - from.getTime()) / DAY);
    if (idx >= 0 && idx < days) counts[idx] += 1;
  }
  return counts;
};

export const dayLabels = (from, days, style = "weekday") =>
  Array.from({ length: days }, (_, i) => {
    const d = new Date(from.getTime() + i * DAY);
    return style === "weekday"
      ? d.toLocaleDateString("en-GB", { weekday: "short" })
      : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  });

export const change = (current, previous) => {
  if (previous === null || previous === undefined || current === null) return null;
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 100);
};

const avgMinutes = (orders) => {
  const durations = orders
    .map((o) => {
      const from = ts(o.pickedUpAt);
      const to = ts(deliveredAt(o));
      return Number.isNaN(from) || Number.isNaN(to) || to < from ? null : (to - from) / 60000;
    })
    .filter((m) => m !== null);
  return durations.length ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;
};

/** Core metrics for one window of orders. */
export const windowMetrics = (orders, from, to) => {
  const created = orders.filter((o) => within(o.createdAt, from, to));
  const delivered = orders.filter((o) => within(deliveredAt(o), from, to));
  const failed = orders.filter((o) => isFailed(o) && within(o.updatedAt, from, to));
  const cancelled = created.filter((o) => o.status === "CANCELLED");
  const customers = new Map();
  for (const o of created) {
    const key = (o.customerPhone || o.customerName || "").replace(/\s/g, "").toLowerCase();
    if (key) customers.set(key, (customers.get(key) || 0) + 1);
  }
  return {
    created: created.length,
    sent: created.filter((o) => o.status !== "CANCELLED").length,
    delivered: delivered.length,
    failed: failed.length,
    cancelled: cancelled.length,
    avgToDoor: avgMinutes(delivered),
    firstTry: null, // not reported by the API
    customers: customers.size,
    repeatCustomers: [...customers.values()].filter((n) => n > 1).length,
    createdOrders: created,
    deliveredOrders: delivered,
    failedOrders: failed,
  };
};

/** Top groups of a list by key, as { label, value, share } rows. */
export const topGroups = (list, keyOf, limit = 4) => {
  const map = new Map();
  for (const item of list) {
    const k = keyOf(item);
    if (!k) continue;
    map.set(k, (map.get(k) || 0) + 1);
  }
  const total = list.length || 1;
  return [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([label, value]) => ({ label, value, share: Math.round((value / total) * 100) }));
};

export const areaOf = (o) => o.region || o.address?.split(",")[0]?.trim() || null;
export const customerKey = (o) => o.customerName || o.customerPhone || null;

export const weekdayOf = (o) => (o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-GB", { weekday: "long" }) : null);
