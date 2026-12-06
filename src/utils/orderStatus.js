import { FAILED_STATUSES } from "../services/orderService";
import { formatTime } from "./format";

// How each backend status reads in the UI (wording from the design).
export const STATUS_META = {
  PENDING: { label: "Waiting", tone: "amber" },
  ASSIGNED: { label: "Assigned", tone: "violet" },
  IN_TRANSIT: { label: "On the way", tone: "blue" },
  DELIVERED: { label: "Delivered", tone: "green" },
  FAILED: { label: "Couldn't deliver", tone: "red" },
  NEEDS_REVIEW: { label: "Needs a look", tone: "red" },
  CANCELLED: { label: "Cancelled", tone: "gray" },
};

export const isFailed = (o) => FAILED_STATUSES.includes(o?.status);

export const statusMeta = (status) =>
  FAILED_STATUSES.includes(status) ? STATUS_META.FAILED : STATUS_META[status] || { label: status || "Unknown", tone: "gray" };

// Order list tabs, in the design's order.
export const ORDER_TABS = [
  { key: "ALL", label: "All", match: () => true },
  { key: "WAITING", label: "Waiting", match: (o) => o.status === "PENDING" },
  { key: "ON_THE_WAY", label: "On the way", match: (o) => o.status === "IN_TRANSIT" },
  { key: "DELIVERED", label: "Delivered", match: (o) => o.status === "DELIVERED" },
  { key: "FAILED", label: "Couldn't deliver", match: isFailed },
  { key: "CANCELLED", label: "Cancelled", match: (o) => o.status === "CANCELLED" },
  { key: "NEEDS_REVIEW", label: "Needs a look", match: (o) => o.status === "NEEDS_REVIEW" },
];

/** "Delivery" column text: what happens next for this order. */
export const deliveryNote = (o) => {
  if (o.status === "DELIVERED") return { text: o.deliveredAt ? `Delivered ${formatTime(o.deliveredAt)}` : "Delivered" };
  if (o.status === "IN_TRANSIT") return { text: o.eta ? `Around ${formatTime(o.eta)}` : "On the way" };
  if (o.status === "ASSIGNED") return { text: "Driver assigned" };
  if (o.status === "PENDING") return { text: "Waiting for pickup" };
  if (o.status === "CANCELLED") return { text: "You cancelled" };
  if (o.status === "NEEDS_REVIEW") return { text: "Needs your review", alert: true };
  if (isFailed(o)) return { text: "Retry needed", alert: true };
  return { text: "—" };
};

export const byNewest = (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0);

export const matchesSearch = (o, q) =>
  !q ||
  [o.reference, o.customerName, o.customerPhone, o.address, o.region, o.driverName].some((v) => v && String(v).toLowerCase().includes(q));
