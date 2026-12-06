const toDate = (value) => {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const isToday = (value) => {
  const d = toDate(value);
  return Boolean(d && sameDay(d, new Date()));
};

export const isYesterday = (value) => {
  const d = toDate(value);
  if (!d) return false;
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return sameDay(d, y);
};

/** 24-hour "10:52". */
export const formatTime = (value) => {
  const d = toDate(value);
  return d ? d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "—";
};

/** "Today 10:52", "Yesterday", or "12 Oct". */
export const formatCreated = (value) => {
  const d = toDate(value);
  if (!d) return "—";
  if (isToday(d)) return `Today ${formatTime(d)}`;
  if (isYesterday(d)) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

/** "today 10:52", "yesterday 17:20", "12 Oct 09:30" — for running sentences. */
export const formatWhen = (value) => {
  const d = toDate(value);
  if (!d) return "—";
  if (isToday(d)) return `today ${formatTime(d)}`;
  if (isYesterday(d)) return `yesterday ${formatTime(d)}`;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${formatTime(d)}`;
};

export const formatDate = (value) => {
  const d = toDate(value);
  return d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—";
};

export const formatDateTime = (value) => {
  const d = toDate(value);
  return d ? `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${formatTime(d)}` : "—";
};

export const CURRENCY = import.meta.env.VITE_CURRENCY || "SAR";

/** "SAR 105" (whole) or "SAR 90.00" (with `decimals`). */
export const formatMoney = (n, { decimals = false } = {}) => {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  const value = Number(n).toLocaleString("en-US", {
    minimumFractionDigits: decimals ? 2 : 0,
    maximumFractionDigits: decimals ? 2 : Number.isInteger(Number(n)) ? 0 : 2,
  });
  return `${CURRENCY} ${value}`;
};

export const formatPrice = (n) => formatMoney(n, { decimals: true });

export const formatNumber = (n) => (n === null || n === undefined ? "—" : Number(n).toLocaleString("en-US"));

export const pct = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export const timeAgo = (value, now = Date.now()) => {
  const d = toDate(value);
  if (!d) return null;
  const s = Math.max(0, Math.round((now - d.getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

/** Masks all but the first and last 3 characters: "1•••••482". */
export const maskId = (value) => {
  if (!value) return "—";
  const s = String(value);
  if (s.length <= 4) return s;
  return `${s[0]}${"•".repeat(Math.max(3, s.length - 4))}${s.slice(-3)}`;
};
