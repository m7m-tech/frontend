import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Ban,
  Bell,
  ClipboardCheck,
  MessageCircle,
  Navigation,
  PackageCheck,
  PackageX,
  TriangleAlert,
  X,
} from "lucide-react";
import { formatTime, isToday, isYesterday } from "../../utils/format";

const ICONS = {
  failed: { Icon: PackageX, cls: "bg-alert-soft text-alert" },
  review: { Icon: TriangleAlert, cls: "bg-alert-soft text-alert" },
  whatsapp: { Icon: MessageCircle, cls: "bg-alert-soft text-alert" },
  on_the_way: { Icon: Navigation, cls: "bg-brand-soft text-black" },
  delivered: { Icon: PackageCheck, cls: "bg-canvas text-black" },
  assigned: { Icon: ClipboardCheck, cls: "bg-canvas text-black" },
  cancelled: { Icon: Ban, cls: "bg-canvas text-black" },
  whatsapp_order: { Icon: MessageCircle, cls: "bg-brand-soft text-black" },
  push: { Icon: Bell, cls: "bg-canvas text-black" },
};

const groupLabel = (at) => (isToday(at) ? "Today" : isYesterday(at) ? "Yesterday" : "Earlier");

const FILTERS = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "problems", label: "Problems" },
];

/** Slide-out list next to the sidebar (full screen on phones). */
const NotificationsPanel = ({ open, onClose, items, unread, onMarkRead, onMarkAllRead, placement = "side" }) => {
  const navigate = useNavigate();
  const [filter, setFilter] = useState("all");
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && onClose();
    const onDown = (e) => {
      if (panelRef.current?.contains(e.target)) return;
      if (e.target.closest?.("[data-notifications-trigger]")) return;
      onClose();
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onDown);
    panelRef.current?.querySelector("button")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onDown);
    };
  }, [open, onClose]);

  const visible = useMemo(
    () => items.filter((n) => (filter === "unread" ? !n.read : filter === "problems" ? n.problem : true)),
    [items, filter]
  );

  const groups = useMemo(() => {
    const map = new Map();
    for (const n of visible) {
      const g = groupLabel(n.at);
      if (!map.has(g)) map.set(g, []);
      map.get(g).push(n);
    }
    return [...map.entries()];
  }, [visible]);

  if (!open) return null;

  const openItem = (n) => {
    onMarkRead(n.id);
    if (n.link) {
      navigate(n.link);
      onClose();
    }
  };

  return (
    <aside
      ref={panelRef}
      role="dialog"
      aria-label="Notifications"
      className={`fixed inset-0 z-[1100] flex animate-[panel-in_.2s_ease-out] flex-col bg-white ${
        placement === "dropdown"
          ? "shadow-2xl sm:inset-auto sm:right-6 sm:top-[80px] sm:max-h-[min(640px,calc(100dvh-100px))] sm:w-[420px] sm:rounded-[20px] sm:border sm:border-line"
          : "shadow-[12px_0_40px_rgba(20,20,20,0.08)] lg:inset-y-0 lg:left-[248px] lg:right-auto lg:w-[420px] lg:border-l-2 lg:border-brand"
      }`}
    >
      <div className="flex items-center justify-between gap-3 px-6 pb-3 pt-6">
        <h2 className="text-xl font-semibold text-black">Notifications</h2>
        <div className="flex items-center gap-3">
          <button type="button" onClick={onMarkAllRead} disabled={!unread} className="text-[13px] font-semibold text-brand hover:text-brand-ink disabled:opacity-40">
            Mark all as read
          </button>
          <button type="button" onClick={onClose} aria-label="Close notifications" className={`grid h-8 w-8 place-items-center rounded-full text-gray hover:bg-canvas ${placement === "dropdown" ? "sm:hidden" : "lg:hidden"}`}>
            <X size={18} />
          </button>
        </div>
      </div>

      <div className="flex gap-2 px-6 pb-4" role="tablist" aria-label="Filter notifications">
        {FILTERS.map((f) => {
          const on = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-3 py-1 text-xs transition ${on ? "bg-brand font-semibold text-black" : "bg-canvas text-black hover:bg-line"}`}
            >
              {f.label}
              {f.key === "unread" && unread > 0 ? ` ${unread}` : ""}
            </button>
          );
        })}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-6">
        {groups.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-8 py-16 text-center">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-canvas text-gray">
              <Bell size={20} aria-hidden="true" />
            </span>
            <p className="text-sm font-medium">{filter === "all" ? "No notifications yet" : filter === "unread" ? "You're all caught up" : "No problems right now"}</p>
            <p className="text-[13px] text-gray">Updates about your orders from the last 7 days show up here.</p>
          </div>
        ) : (
          groups.map(([label, list]) => (
            <section key={label} aria-label={label}>
              <h3 className="px-6 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-gray">{label}</h3>
              <ul>
                {list.map((n) => {
                  const { Icon, cls } = ICONS[n.kind] || ICONS.push;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => openItem(n)}
                        className={`flex w-full items-start gap-3 px-6 py-3 text-left transition hover:bg-canvas/70 ${n.read ? "" : "bg-[#FAFAF7]"}`}
                      >
                        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${cls}`}>
                          <Icon size={17} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-black">{n.title}</span>
                          {n.detail && <span className="mt-0.5 block text-xs leading-snug text-gray">{n.detail}</span>}
                          <span className={`mt-0.5 block text-[11px] ${n.read ? "text-gray" : "font-medium text-brand"}`}>{formatTime(n.at)}</span>
                        </span>
                        {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))
        )}
      </div>
    </aside>
  );
};

export default NotificationsPanel;
