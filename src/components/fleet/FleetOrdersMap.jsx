import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { ChevronDown, Maximize2, Minus, Plus, Search, X } from "lucide-react";
import { COUNTRY_VIEWS, WORLD_VIEW } from "../../utils/geo";
import { minutesLate } from "../../utils/fleet";
import { SoftPill, fleetStatusMeta } from "./FleetKit";

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const PARCEL =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/></svg>';
const HOUSE =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

const kindOf = (o, now) => (minutesLate(o, now) != null ? "rx-late" : o.status === "IN_TRANSIT" ? "" : o.status === "ASSIGNED" ? "rx-assigned" : "rx-waiting");

const orderIcon = (kind, selected) =>
  L.divIcon({ className: "routex-marker", iconSize: [0, 0], html: `<div class="rx-order ${kind} ${selected ? "is-selected" : ""}"><span>${PARCEL}</span></div>` });
const hubIcon = L.divIcon({ className: "routex-marker", iconSize: [0, 0], html: `<div class="rx-hub"><span>${HOUSE}</span></div>` });

export const SHOW_OPTIONS = [
  { value: "ACTIVE", label: "All active orders", match: (o) => ["IN_TRANSIT", "ASSIGNED", "PENDING"].includes(o.status) },
  { value: "ON_THE_WAY", label: "On the way", match: (o) => o.status === "IN_TRANSIT" },
  { value: "PICKUP", label: "Waiting for pickup", match: (o) => ["ASSIGNED", "PENDING"].includes(o.status) },
  { value: "DELAYED", label: "Delayed", match: (o, now) => minutesLate(o, now) != null },
];

const Fit = ({ points, fallback }) => {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 14);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [70, 70], maxZoom: 15 });
    else map.setView(fallback.center, fallback.zoom);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
};

const Zoom = () => {
  const map = useMap();
  const btn = "grid h-10 w-10 place-items-center rounded-full border border-line bg-white text-black shadow-sm hover:bg-canvas";
  return (
    <div className="absolute bottom-4 right-4 z-[500] flex flex-col gap-2">
      <button type="button" aria-label="Zoom in" className={btn} onClick={() => map.zoomIn()}>
        <Plus size={18} />
      </button>
      <button type="button" aria-label="Zoom out" className={btn} onClick={() => map.zoomOut()}>
        <Minus size={18} />
      </button>
    </div>
  );
};

const ShowMenu = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const current = SHOW_OPTIONS.find((o) => o.value === value);
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-4 text-[12px] shadow-sm hover:bg-canvas"
      >
        <span className="hidden text-gray sm:inline">Show</span>
        <span className="font-semibold">{current.label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && (
        <ul role="listbox" className="absolute left-0 top-[calc(100%+6px)] z-[600] min-w-[12rem] origin-top-left animate-[rx-pop_.16s_ease-out] rounded-2xl border border-line bg-white p-1.5 shadow-xl">
          {SHOW_OPTIONS.map((o) => (
            <li key={o.value}>
              <button
                type="button"
                role="option"
                aria-selected={o.value === value}
                onClick={() => {
                  onChange(o.value);
                  setOpen(false);
                }}
                className={`w-full rounded-xl px-3 py-2 text-left text-[13px] hover:bg-canvas ${o.value === value ? "font-semibold" : ""}`}
              >
                {o.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const View = ({ orders, hub, country, now, expanded, onToggle, className }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [show, setShow] = useState("ACTIVE");
  const [selectedId, setSelectedId] = useState(null);
  // Phones: the search starts as a magnifier button and opens across the
  // top row when tapped, so the controls don't cover half the map.
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef(null);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);
  const closeSearch = () => {
    setQuery("");
    setSearchOpen(false);
    searchRef.current?.blur();
  };

  const filter = SHOW_OPTIONS.find((o) => o.value === show);
  const q = query.trim().toLowerCase();
  const active = useMemo(() => orders.filter((o) => filter.match(o, now)), [orders, filter, now]);
  const visible = useMemo(
    () =>
      active.filter(
        (o) => o.coords && (!q || [o.reference, o.customerName, o.driverName, o.region, o.address, o.storeName].some((v) => v && String(v).toLowerCase().includes(q)))
      ),
    [active, q]
  );
  const unplaced = active.filter((o) => !o.coords).length;
  const open = searchOpen || Boolean(q);
  const selected = visible.find((o) => o.id === selectedId) || null;
  const fallback = COUNTRY_VIEWS[country] || WORLD_VIEW;
  const points = [...visible.map((o) => o.coords), ...(hub && !q ? [hub] : [])];

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <MapContainer center={fallback.center} zoom={fallback.zoom} zoomControl={false} scrollWheelZoom={expanded} className="routex-map h-full w-full" attributionControl>
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <Fit points={points} fallback={fallback} />
        {hub && <Marker position={[hub.lat, hub.lng]} icon={hubIcon} keyboard={false} title="Your head office" />}
        {visible.map((o) => (
          <Marker
            key={o.id}
            position={[o.coords.lat, o.coords.lng]}
            icon={orderIcon(kindOf(o, now), o.id === selectedId)}
            title={`${o.reference} · ${fleetStatusMeta(o, now).label}`}
            eventHandlers={{ click: () => setSelectedId(o.id === selectedId ? null : o.id) }}
          />
        ))}
        <Zoom />
      </MapContainer>

      {/* Top bar: search + filter + status + expand */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[500] flex items-start gap-2">
        {/* Phones: the pill grows from the magnifier across the row (over the
            Show menu, which fades out). From sm up it's a normal search box. */}
        <span className="h-11 w-11 shrink-0 sm:hidden" aria-hidden="true" />
        <div
          className={`pointer-events-auto absolute left-0 top-0 z-10 flex h-11 items-center overflow-hidden rounded-full bg-white shadow-sm transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] sm:static sm:w-auto sm:max-w-[240px] sm:flex-1 sm:pr-4 ${
            open ? "w-[calc(100%-52px)] pr-1.5" : "w-11"
          }`}
        >
          <button
            type="button"
            onClick={() => (open ? searchRef.current?.focus() : setSearchOpen(true))}
            aria-label="Search the map"
            aria-expanded={open}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-black sm:w-10 sm:pl-1.5 sm:text-gray"
          >
            <Search size={17} aria-hidden="true" />
          </button>
          <input
            ref={searchRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && closeSearch()}
            placeholder="Search order, driver or district"
            aria-label="Search orders on the map"
            className={`h-full min-w-0 flex-1 bg-transparent text-[12px] outline-none transition-opacity duration-200 placeholder:text-gray/80 sm:pointer-events-auto sm:opacity-100 ${
              open ? "opacity-100 delay-100" : "pointer-events-none opacity-0"
            }`}
          />
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search"
            tabIndex={open ? 0 : -1}
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-gray transition-opacity duration-200 hover:bg-canvas sm:hidden ${open ? "opacity-100 delay-100" : "pointer-events-none opacity-0"}`}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>
        <div className={`shrink-0 transition-opacity duration-200 sm:pointer-events-auto sm:opacity-100 ${open ? "pointer-events-none opacity-0" : "pointer-events-auto opacity-100 delay-75"}`}>
          <ShowMenu value={show} onChange={setShow} />
        </div>
        <div className="pointer-events-auto ml-auto flex items-center gap-2">
          <span className="hidden h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[11px] shadow-sm sm:inline-flex" aria-live="polite">
            <span className="font-semibold">{visible.length}</span>
            <span className="text-gray">drop-off{visible.length === 1 ? "" : "s"}{unplaced ? ` · ${unplaced} not on the map` : ""}</span>
          </span>
          <button
            type="button"
            onClick={onToggle}
            aria-label={expanded ? "Close full-screen map" : "Expand map"}
            title={expanded ? "Close (Esc)" : "Expand map"}
            className="grid h-11 w-11 place-items-center rounded-full bg-white text-black shadow-sm hover:bg-canvas"
          >
            {expanded ? <X size={18} /> : <Maximize2 size={17} />}
          </button>
        </div>
      </div>

      {/* Selected order */}
      {selected && (
        <div key={selected.id} className="absolute bottom-4 left-4 z-[500] w-[min(320px,calc(100%-90px))] animate-[rx-rise_.2s_ease-out] rounded-2xl bg-white p-3.5 shadow-[0_8px_24px_rgba(20,20,20,0.14)]">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold">{selected.reference}</p>
            <SoftPill tone={fleetStatusMeta(selected, now).tone}>{fleetStatusMeta(selected, now).label}</SoftPill>
            <button type="button" onClick={() => setSelectedId(null)} aria-label="Close" className="ml-auto grid h-7 w-7 place-items-center rounded-full text-gray hover:bg-canvas">
              <X size={14} />
            </button>
          </div>
          <p className="mt-0.5 truncate text-[12px] text-gray">
            {[selected.driverName || "No driver yet", selected.region || selected.address].filter(Boolean).join(" · ")}
          </p>
          <button type="button" onClick={() => navigate(`/fleet/orders/${selected.id}`)} className="mt-2.5 h-9 w-full rounded-full bg-black text-[12px] font-medium text-white hover:bg-deep">
            Open order
          </button>
        </div>
      )}

      {!visible.length && (
        <div className="pointer-events-none absolute inset-x-0 bottom-16 z-[500] mx-auto w-fit rounded-full bg-white px-4 py-2 text-[12px] text-gray shadow-sm">
          {q ? "No orders match your search." : "No active orders on the map right now."}
        </div>
      )}
    </div>
  );
};

/**
 * Today's active orders at their drop-off points (the address the backend
 * geocoded) plus the head office. Driver positions aren't available to the
 * web app, so the map shows where orders are going, not where drivers are.
 */
const FleetOrdersMap = ({ orders, hub, country, now = Date.now(), className = "" }) => {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (e) => e.key === "Escape" && setExpanded(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  const props = { orders, hub, country, now };
  return (
    <>
      <View {...props} expanded={false} onToggle={() => setExpanded(true)} className={className} />
      {expanded && (
        <div className="fixed inset-0 z-[1200] bg-black/50 sm:p-6" role="dialog" aria-modal="true" aria-label="Orders map" onMouseDown={(e) => e.target === e.currentTarget && setExpanded(false)}>
          <View {...props} expanded onToggle={() => setExpanded(false)} className="h-full w-full bg-white sm:rounded-[20px]" />
        </div>
      )}
    </>
  );
};

export default FleetOrdersMap;
