import React, { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Check, ChevronDown, ChevronLeft, ChevronRight, Eye, Package } from "lucide-react";
import { isFailed } from "../../utils/orderStatus";
import { minutesLate } from "../../utils/fleet";
import { initialsOf } from "../../services/companyService";

// Building blocks of the delivery-company screens (design: white 20px cards,
// pill tab groups with a lime active tab, soft borderless status pills).

export const Panel = ({ as: Tag = "section", className = "", children, ...rest }) => (
  <Tag className={`rounded-[20px] border border-line bg-white ${className}`} {...rest}>
    {children}
  </Tag>
);

export const PanelTitle = ({ children, action, sub, className = "" }) => (
  <div className={`flex items-start justify-between gap-3 ${className}`}>
    <div className="min-w-0">
      <h2 className="text-lg font-semibold leading-tight text-black">{children}</h2>
      {sub && <p className="mt-0.5 text-xs text-gray">{sub}</p>}
    </div>
    {action}
  </div>
);

/** Round outlined ↗ button that opens the full page behind a card. */
export const OpenButton = ({ to, label }) => (
  <Link to={to} aria-label={label} title={label} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-white text-black transition hover:bg-canvas">
    <ArrowUpRight size={16} aria-hidden="true" />
  </Link>
);

const STAT_TONES = {
  plain: "border-line bg-white",
  focus: "border-brand bg-white ring-1 ring-brand",
  alert: "border-alert/50 bg-alert-soft",
};

/** KPI tile: label, big number, small caption on the right. */
export const StatCard = ({ label, value, caption, tone = "plain", onClick, active, icon, dot }) => {
  const Tag = onClick ? "button" : "div";
  const t = active ? (tone === "alert" ? "alert" : "focus") : tone === "alert" && value ? "alert" : "plain";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      aria-pressed={onClick ? Boolean(active) : undefined}
      className={`flex min-w-0 flex-col rounded-[20px] border px-4 py-3.5 text-left transition ${STAT_TONES[t]} ${onClick ? "hover:border-black/25" : ""}`}
    >
      <span className={`flex items-center gap-1.5 text-[13px] ${t === "alert" ? "text-alert" : "text-black"}`}>
        {dot && <span className={`h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden="true" />}
        {icon}
        {label}
      </span>
      <span className="mt-1 flex items-end justify-between gap-2">
        <span className={`text-[28px] font-semibold leading-none tracking-[-0.02em] ${t === "alert" ? "text-alert" : "text-black"}`}>{value ?? "—"}</span>
        {caption && <span className={`truncate pb-0.5 text-[11px] ${t === "alert" ? "text-alert/80" : "text-gray"}`}>{caption}</span>}
      </span>
    </Tag>
  );
};

/** Rounded group of tabs; the active one is a lime pill. */
export const PillTabs = ({ tabs, value, onChange, counts = {}, label, className = "" }) => (
  <div role="tablist" aria-label={label} className={`no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-full border border-line bg-white p-1 ${className}`}>
    {tabs.map((t) => {
      const on = t.key === value;
      const n = counts[t.key];
      return (
        <button
          key={t.key}
          type="button"
          role="tab"
          aria-selected={on}
          onClick={() => onChange(t.key)}
          className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[13px] transition ${on ? "bg-brand font-semibold text-black" : "text-black hover:bg-canvas"}`}
        >
          {t.label}
          {n !== undefined && <span className={`font-semibold ${!on && t.alert && n ? "text-alert" : ""}`}>{n}</span>}
        </button>
      );
    })}
  </div>
);

const SOFT = {
  green: "bg-brand-soft text-st-green",
  blue: "bg-st-blue-soft text-st-blue",
  red: "bg-alert-soft text-alert",
  amber: "bg-st-amber-soft text-st-amber",
  gray: "bg-st-gray-soft text-black/70",
  dark: "bg-st-gray-soft text-black",
};

export const SoftPill = ({ tone = "gray", children, dot = true, className = "" }) => (
  <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ${SOFT[tone]} ${className}`}>
    {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
    {children}
  </span>
);

const FLEET_STATUS = {
  PENDING: { label: "Waiting", tone: "dark" },
  ASSIGNED: { label: "Assigned", tone: "blue" },
  IN_TRANSIT: { label: "On the way", tone: "green" },
  DELIVERED: { label: "Delivered", tone: "gray" },
  NEEDS_REVIEW: { label: "Needs a look", tone: "amber" },
  CANCELLED: { label: "Cancelled", tone: "gray" },
};

export const fleetStatusMeta = (o, now) => {
  if (minutesLate(o, now) != null) return { label: "Delayed", tone: "red" };
  if (isFailed(o)) return { label: "Couldn't deliver", tone: "amber" };
  return FLEET_STATUS[o.status] || { label: o.status || "Unknown", tone: "gray" };
};

export const FleetStatus = ({ order, now }) => {
  const m = fleetStatusMeta(order, now);
  return <SoftPill tone={m.tone}>{m.label}</SoftPill>;
};

/** Order number with the parcel tile and the business under it. */
export const OrderRef = ({ order, to }) => (
  <div className="flex min-w-0 items-center gap-3">
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-canvas text-black/70">
      <Package size={15} strokeWidth={1.75} aria-hidden="true" />
    </span>
    <span className="min-w-0">
      {to ? (
        <Link to={to} className="block truncate text-[13px] font-semibold text-black hover:underline">
          {order.reference}
        </Link>
      ) : (
        <span className="block truncate text-[13px] font-semibold text-black">{order.reference}</span>
      )}
      {order.storeName && <span className="block truncate text-[11px] text-brand-ink">{order.storeName}</span>}
    </span>
  </div>
);

export const EyeLink = ({ to, label }) => (
  <Link to={to} aria-label={label} title={label} className="grid h-8 w-8 place-items-center rounded-full text-black/60 transition hover:bg-canvas hover:text-black">
    <Eye size={17} strokeWidth={1.75} aria-hidden="true" />
  </Link>
);

export const PersonAvatar = ({ src, name, size = 28, className = "" }) => (
  <span
    className={`grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-soft text-[10px] font-semibold text-brand-ink ring-2 ring-brand ${className}`}
    style={{ width: size, height: size }}
  >
    {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : initialsOf(name || "")}
  </span>
);

/** "Driver Any ⌄" filter pill: grey caption, bold value, menu of options. */
export const FilterPill = ({ caption, value, options, onChange, align = "left", className = "" }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const id = useId();
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const current = options.find((o) => o.value === value) || options[0];
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-white pl-3.5 pr-3 text-[12px] hover:bg-canvas"
      >
        <span className="text-gray">{caption}</span>
        <span className="font-semibold text-black">{current?.short || current?.label}</span>
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <ul id={id} role="listbox" className={`absolute top-[calc(100%+6px)] z-[600] max-h-72 min-w-[11rem] overflow-y-auto rounded-2xl border border-line bg-white p-1.5 shadow-xl ${align === "right" ? "right-0" : "left-0"}`}>
          {options.map((opt) => (
            <li key={opt.value}>
              <button
                type="button"
                role="option"
                aria-selected={opt.value === value}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-[13px] hover:bg-canvas"
              >
                {opt.label}
                {opt.value === value && <Check size={14} className="text-brand-ink" aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const pageList = (page, count) => {
  if (count <= 5) return Array.from({ length: count }, (_, i) => i + 1);
  const set = new Set([1, 2, page - 1, page, page + 1, count].filter((p) => p >= 1 && p <= count));
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push("…");
    out.push(p);
  });
  return out;
};

export const Pager = ({ page, count, onChange, summary }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
    <span className="text-[11px] text-gray">{summary}</span>
    {count > 1 && (
      <nav aria-label="Pages" className="flex items-center gap-1">
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onChange(page - 1)} className="grid h-8 w-8 place-items-center rounded-full border border-line hover:bg-canvas disabled:opacity-30">
          <ChevronLeft size={15} />
        </button>
        {pageList(page, count).map((p, i) =>
          p === "…" ? (
            <span key={`gap${i}`} className="px-1 text-xs text-gray">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              aria-current={p === page ? "page" : undefined}
              onClick={() => onChange(p)}
              className={`grid h-8 min-w-8 place-items-center rounded-full px-1 text-xs ${p === page ? "bg-black font-semibold text-white" : "text-black hover:bg-canvas"}`}
            >
              {p}
            </button>
          )
        )}
        <button type="button" aria-label="Next page" disabled={page >= count} onClick={() => onChange(page + 1)} className="grid h-8 w-8 place-items-center rounded-full border border-line hover:bg-canvas disabled:opacity-30">
          <ChevronRight size={15} />
        </button>
      </nav>
    )}
  </div>
);

/** Table header row on the warm grey band, as in the design. */
export const Th = ({ children, className = "" }) => <th className={`relative px-4 py-2.5 text-[11px] font-normal text-gray first:pl-5 last:pr-5 ${className}`}>{children}</th>;

export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};
