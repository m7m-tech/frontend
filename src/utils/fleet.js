import { isFailed } from "./orderStatus";
import { formatTime, isToday } from "./format";

// Everything the delivery-company screens show is derived from two backend
// lists: GET /fleet/orders and GET /owner/drivers. Nothing here invents a
// position, a shift or a link status the backend doesn't send.

export const ACTIVE_STATUSES = ["PENDING", "ASSIGNED", "NEEDS_REVIEW"];

const ms = (v) => (v ? new Date(v).getTime() : NaN);

/** Minutes the order is past its ETA (> 0), or null when it isn't late. */
export const minutesLate = (o, now = Date.now()) => {
  if (!o.eta || !["IN_TRANSIT", "ASSIGNED"].includes(o.status)) return null;
  const late = Math.round((now - ms(o.eta)) / 60000);
  return late > 0 ? late : null;
};

export const isDelayed = (o, now) => minutesLate(o, now) != null;

// Tabs in the design's order. "Delayed" overlaps the others on purpose: it's
// a lens on late orders, the way the design counts it.
export const FLEET_ORDER_TABS = [
  { key: "ALL", label: "All", match: () => true },
  { key: "ACTIVE", label: "Active", match: (o) => ACTIVE_STATUSES.includes(o.status) },
  { key: "ON_THE_WAY", label: "On the way", match: (o) => o.status === "IN_TRANSIT" },
  { key: "DELIVERED", label: "Delivered", match: (o) => o.status === "DELIVERED" },
  { key: "DELAYED", label: "Delayed", match: (o, now) => isDelayed(o, now), alert: true },
  { key: "FAILED", label: "Couldn't deliver", match: isFailed, alert: true },
];

export const countTabs = (orders, now = Date.now()) =>
  Object.fromEntries(FLEET_ORDER_TABS.map((t) => [t.key, orders.filter((o) => t.match(o, now)).length]));

/** ETA column: "12 min", "+14 min" (late, red), the delivery time, or "—". */
export const etaCell = (o, now = Date.now()) => {
  if (o.status === "DELIVERED") return { text: o.deliveredAt ? formatTime(o.deliveredAt) : "Delivered" };
  if (!o.eta || !["IN_TRANSIT", "ASSIGNED"].includes(o.status)) return { text: "—", muted: true };
  const late = minutesLate(o, now);
  if (late != null) return { text: `+${late} min`, alert: true };
  return { text: `${Math.max(1, Math.round((ms(o.eta) - now) / 60000))} min` };
};

export const packageText = (o) => (o.itemCount ? `${o.itemCount} item${o.itemCount === 1 ? "" : "s"}` : "—");

export const todaysOrders = (orders) => orders.filter((o) => isToday(o.createdAt));

// ---- Drivers ------------------------------------------------------------------

/** Orders store the driver's user id; the roster is keyed by profile id. */
export const driverMatches = (driver, o) =>
  Boolean(o.driverId) && [driver.userId, driver.id].filter(Boolean).map(String).includes(String(o.driverId));

export const ordersOfDriver = (driver, orders) => orders.filter((o) => driverMatches(driver, o));

// What a driver is doing, as far as their orders tell. The backend has no
// shift, online or GPS state for the web app, so those aren't claimed.
export const DRIVER_ACTIVITY = {
  DELIVERING: { label: "Delivering", tone: "green" },
  PICKING_UP: { label: "Picking up", tone: "blue" },
  FREE: { label: "No active order", tone: "gray" },
};

export const driverActivity = (driver, orders) => {
  const mine = ordersOfDriver(driver, orders);
  const delivering = mine.find((o) => o.status === "IN_TRANSIT");
  if (delivering) return { key: "DELIVERING", order: delivering, ...DRIVER_ACTIVITY.DELIVERING };
  const pickup = mine.find((o) => o.status === "ASSIGNED");
  if (pickup) return { key: "PICKING_UP", order: pickup, ...DRIVER_ACTIVITY.PICKING_UP };
  return { key: "FREE", order: null, ...DRIVER_ACTIVITY.FREE };
};

/** Latest timestamp among a driver's orders — the last thing they did. */
export const lastActivityAt = (driver, orders) => {
  let best = 0;
  for (const o of ordersOfDriver(driver, orders)) {
    for (const t of [o.deliveredAt, o.pickedUpAt, o.assignedAt, o.updatedAt]) {
      const v = ms(t);
      if (v > best) best = v;
    }
  }
  return best ? new Date(best).toISOString() : null;
};

// ---- Businesses ------------------------------------------------------------------

const startOfMonth = (d = new Date(), offset = 0) => new Date(d.getFullYear(), d.getMonth() + offset, 1).getTime();

/**
 * Businesses that have sent orders to this company, from the orders
 * themselves. (The backend has no business ↔ company link list.)
 */
export const businessesFromOrders = (orders) => {
  const thisMonth = startOfMonth();
  const map = new Map();
  for (const o of orders) {
    const key = o.storeId || o.storeName;
    if (!key) continue;
    if (!map.has(key)) map.set(key, { key, id: o.storeId, name: o.storeName || "Business", area: o.storeArea, month: 0, today: 0, waiting: 0, lastOrderAt: null, total: 0 });
    const b = map.get(key);
    if (!b.name && o.storeName) b.name = o.storeName;
    if (!b.area && o.storeArea) b.area = o.storeArea;
    b.total += 1;
    const created = ms(o.createdAt);
    if (created >= thisMonth) b.month += 1;
    if (isToday(o.createdAt)) b.today += 1;
    if (["PENDING", "ASSIGNED"].includes(o.status)) b.waiting += 1;
    if (!b.lastOrderAt || created > ms(b.lastOrderAt)) b.lastOrderAt = o.createdAt;
  }
  return [...map.values()].sort((a, b) => b.month - a.month || ms(b.lastOrderAt) - ms(a.lastOrderAt));
};

export const monthCounts = (orders) => {
  const thisMonth = startOfMonth();
  const lastMonth = startOfMonth(new Date(), -1);
  let current = 0;
  let previous = 0;
  for (const o of orders) {
    const t = ms(o.createdAt);
    if (t >= thisMonth) current += 1;
    else if (t >= lastMonth) previous += 1;
  }
  return { current, previous, change: previous ? Math.round(((current - previous) / previous) * 100) : null };
};

// ---- CSV ---------------------------------------------------------------------------

const csvCell = (v) => {
  const s = v == null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const fleetOrdersCsv = (orders) => {
  const head = ["Order", "Business", "Customer", "Phone", "Area", "Address", "Items", "Driver", "Status", "Created", "ETA", "Delivered"];
  const rows = orders.map((o) => [o.reference, o.storeName, o.customerName, o.customerPhone, o.region, o.address, o.itemCount || "", o.driverName, o.status, o.createdAt, o.eta, o.deliveredAt]);
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n");
};

export const downloadText = (text, filename, type = "text/csv;charset=utf-8") => {
  const url = URL.createObjectURL(new Blob(["﻿", text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
