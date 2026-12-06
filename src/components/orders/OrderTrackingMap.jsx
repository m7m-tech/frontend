import React, { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Polyline, TileLayer, ZoomControl, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPinOff, Maximize2, X } from "lucide-react";
import { formatDistance } from "../../utils/geo";
import { useOrderLive } from "../../hooks/useLiveTracking";
import { formatTime } from "../../utils/format";

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// A driver position older than this is shown as stale rather than "Live".
const STALE_MS = 3 * 60 * 1000;

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const pin = (kind, label, side = "right") =>
  L.divIcon({
    className: "routex-marker",
    iconSize: [0, 0],
    html: `<div class="rx-pin rx-${kind}"><span class="rx-dot"></span>${label ? `<span class="rx-label rx-${side}">${esc(label)}</span>` : ""}</div>`,
  });

// Other drop-offs on the same run: numbered, or ticked once delivered.
const stopIcon = (s) =>
  L.divIcon({
    className: "routex-marker",
    iconSize: [0, 0],
    html: `<div class="rx-stop ${s.delivered ? "is-done" : ""}"><span>${s.delivered ? "✓" : esc(s.n ?? "")}</span></div>`,
  });

const FitTo = ({ points }) => {
  const map = useMap();
  // Refit only when the set of points moves noticeably (~10 m), not on every poll.
  const key = points.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    if (!points.length) return;
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 16);
    // Extra room at the top (status chip) and bottom (summary card) so no
    // pin hides under the overlays; labels need room on the sides.
    else map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { paddingTopLeft: [70, 56], paddingBottomRight: [90, 96], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
};

const ago = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s ago`;
  const m = Math.round(s / 60);
  return m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

const useNow = (active, every = 5000) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(t);
  }, [active, every]);
  return now;
};

// Statuses where a driver is attached to the order.
const WITH_DRIVER = ["ASSIGNED", "IN_TRANSIT"];

/**
 * Driver → customer figures, once a driver is assigned. There is no shop
 * leg: distance, arrival time and the road route are between the driver and
 * the delivery spot, and come from the backend's routing engine. Nothing is
 * derived from straight lines, so when the backend doesn't send them they
 * aren't shown.
 */
export const trackingFigures = (order, _shop, now, run = null) => {
  const customer = order.coords || run?.mine?.coords || null;
  const inTransit = order.status === "IN_TRANSIT";

  // Live socket run first (driver position + road route split where they are).
  if (run) {
    const etaSec = run.etaSec;
    return {
      customer,
      driver: run.driver,
      route: null,
      traveled: run.traveled,
      remaining: run.remaining,
      stops: run.stops,
      live: true,
      lastSeenAt: run.lastSeenAt,
      stale: run.status === "STALE",
      distanceM: run.distanceM,
      etaSec,
      expectedAt: inTransit && etaSec != null ? new Date(now + etaSec * 1000).toISOString() : order.eta || null,
    };
  }

  const t = WITH_DRIVER.includes(order.status) ? order.tracking : null;
  const driver = t?.driver || null;

  let etaSec = null;
  if (inTransit && order.eta && new Date(order.eta).getTime() > now) etaSec = (new Date(order.eta).getTime() - now) / 1000;
  else if (t?.etaSec != null) etaSec = t.etaSec;
  const expectedAt = inTransit ? order.eta || (etaSec != null ? new Date(now + etaSec * 1000).toISOString() : null) : null;

  return { customer, driver, route: t?.route || null, distanceM: t?.distanceM ?? null, etaSec, expectedAt };
};

/**
 * "Where your order is" map for one order: the delivery spot (the address as
 * the backend geocoded it) and, once a driver is assigned, the driver's last
 * reported position with the route between them when the backend sends it.
 */
const OrderTrackingMap = ({ order, shop, fetchedAt, live: liveEnabled = true, className = "" }) => {
  const tick = useNow(WITH_DRIVER.includes(order.status));
  const live = useOrderLive(order, liveEnabled);
  const now = live.run ? live.now : tick;
  const f = useMemo(() => trackingFigures(order, shop, now, live.run), [order, shop, now, live.run]);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = (e) => e.key === "Escape" && setExpanded(false);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [expanded]);

  if (!f.customer) {
    return (
      <div className={`grid place-items-center rounded-xl border border-dashed border-line bg-canvas p-6 text-center ${className}`}>
        <div>
          <MapPinOff size={22} className="mx-auto text-gray" aria-hidden="true" />
          <p className="mt-2 text-sm font-medium">This address isn't on the map yet</p>
          <p className="mt-0.5 text-xs text-gray">RouteX finds the spot from the address. If it's unclear, edit the address so drivers can find it.</p>
        </div>
      </div>
    );
  }

  const view = (big) => <MapView order={order} f={f} now={now} fetchedAt={fetchedAt} phase={live.phase} expanded={big} onToggle={() => setExpanded(!big)} />;

  return (
    <>
      <div className={`relative overflow-hidden rounded-xl border border-line ${className}`}>{view(false)}</div>
      {expanded && (
        <div className="fixed inset-0 z-1200 flex items-stretch bg-black/50 p-0 sm:p-6" role="dialog" aria-modal="true" aria-label="Order map" onMouseDown={(e) => e.target === e.currentTarget && setExpanded(false)}>
          <div className="relative w-full overflow-hidden bg-white sm:rounded-2xl">{view(true)}</div>
        </div>
      )}
    </>
  );
};

const MapView = ({ order, f, now, fetchedAt, phase, expanded, onToggle }) => {
  const inTransit = order.status === "IN_TRANSIT";
  const hasDriver = WITH_DRIVER.includes(order.status);
  const minutes = f.etaSec != null ? Math.max(1, Math.round(f.etaSec / 60)) : null;
  const driverAt = f.driver && (f.live ? f.lastSeenAt : order.tracking?.at ? new Date(order.tracking.at).getTime() : fetchedAt);
  const stale = f.live ? f.stale || (driverAt && now - driverAt > 30000) : driverAt && now - driverAt > STALE_MS;
  const firstName = order.customerName?.split(" ")[0] || "Customer";
  const otherStops = (f.stops || []).filter((s) => s.orderId !== String(order.id) && s.coords);

  // Only the delivery spot until a driver is assigned; then the driver and
  // what's left of the route (the driven part doesn't need to fit).
  const points = [f.driver, f.customer, ...(f.live ? f.remaining || [] : f.route || [])].filter(Boolean);
  const chip = f.driver
    ? `${stale ? "Last seen" : "Live"} · updated ${ago(Math.max(0, now - driverAt))}`
    : inTransit && phase === "live"
      ? "Waiting for the driver's location"
      : hasDriver && !inTransit
        ? "Live location starts when the driver sets off"
        : "Driver location not shared yet";

  return (
    <>
      <MapContainer
        center={[f.customer.lat, f.customer.lng]}
        zoom={15}
        scrollWheelZoom={expanded}
        zoomControl={false}
        className={`routex-map h-full w-full ${expanded ? "rx-expanded" : ""}`}
        attributionControl
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <FitTo points={points} />
        {expanded && <ZoomControl position="topright" />}
        {f.live && f.traveled?.length > 1 && (
          <Polyline positions={f.traveled.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#9A9A94", weight: 5, opacity: 0.9, lineCap: "round", lineJoin: "round" }} />
        )}
        {f.live && f.remaining?.length > 1 && (
          <>
            <Polyline positions={f.remaining.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#141414", weight: 8, opacity: 0.12, lineCap: "round", lineJoin: "round" }} />
            <Polyline positions={f.remaining.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#6CC000", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" }} />
          </>
        )}
        {otherStops.map((s) => (
          <Marker key={s.orderId} position={[s.coords.lat, s.coords.lng]} icon={stopIcon(s)} keyboard={false} interactive={false} />
        ))}
        {!f.live && f.route && (
          <>
            <Polyline positions={f.route.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#141414", weight: 8, opacity: 0.12, lineCap: "round", lineJoin: "round" }} />
            <Polyline positions={f.route.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#6CC000", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" }} />
          </>
        )}
        <Marker position={[f.customer.lat, f.customer.lng]} icon={pin("dest", firstName, "left")} keyboard={false} interactive={false} />
        {f.driver && (
          <Marker
            position={[f.driver.lat, f.driver.lng]}
            icon={pin(stale ? "driver rx-stale" : "driver", minutes ? `Driver · ${minutes} min` : "Driver", "right-dark")}
            keyboard={false}
            interactive={false}
            zIndexOffset={1000}
          />
        )}
      </MapContainer>

      <button
        type="button"
        onClick={onToggle}
        autoFocus={expanded}
        aria-label={expanded ? "Close full-screen map" : "Expand map"}
        title={expanded ? "Close (Esc)" : "Expand map"}
        className="absolute right-2.5 top-2.5 z-500 grid h-8 w-8 place-items-center rounded-full bg-white text-black shadow-sm transition hover:bg-canvas"
      >
        {expanded ? <X size={16} aria-hidden="true" /> : <Maximize2 size={15} aria-hidden="true" />}
      </button>

      {/* Status chip */}
      {hasDriver && (
        <span className="pointer-events-none absolute left-2.5 top-2.5 z-500 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium shadow-sm" aria-live="polite">
          <span className={`h-1.5 w-1.5 rounded-full ${f.driver && !stale ? "animate-pulse bg-brand" : "bg-gray"}`} aria-hidden="true" />
          {chip}
        </span>
      )}

      {/* Summary card */}
      <div className={`pointer-events-none absolute bottom-2.5 z-500 rounded-xl bg-white px-3.5 py-2.5 shadow-[0_4px_16px_rgba(20,20,20,0.12)] ${expanded ? "left-1/2 w-[calc(100%-1.25rem)] max-w-md -translate-x-1/2" : "inset-x-2.5"}`}>
        {inTransit ? (
          <>
            <p className="text-[13px] font-semibold text-black">{minutes ? `Arriving in about ${minutes} min` : "On the way to the customer"}</p>
            <p className="text-[11px] text-gray">
              {[f.distanceM != null && `${formatDistance(f.distanceM)} away by road`, f.expectedAt && `expected ${formatTime(f.expectedAt)}`].filter(Boolean).join(" · ") ||
                (f.driver ? "Route and arrival time will show once RouteX has them" : "Distance and arrival time show once the driver shares a location")}
            </p>
          </>
        ) : hasDriver ? (
          <>
            <p className="text-[13px] font-semibold text-black">Driver assigned · picking it up</p>
            <p className="text-[11px] text-gray">
              {f.distanceM != null
                ? `${formatDistance(f.distanceM)} from the customer by road`
                : f.driver
                  ? "Distance to the customer will show once RouteX has the route"
                  : "Distance and arrival time show once the driver sets off"}
            </p>
          </>
        ) : (
          <>
            <p className="text-[13px] font-semibold text-black">Delivery spot</p>
            <p className="text-[11px] text-gray">Where the customer will receive it</p>
          </>
        )}
      </div>
    </>
  );
};

export default OrderTrackingMap;
