import React, { useEffect } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Minus, Plus } from "lucide-react";
import { COUNTRY_VIEWS, WORLD_VIEW } from "../../utils/geo";

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const PARCEL =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7"/></svg>';

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const driverIcon = (name, stale, selected) =>
  L.divIcon({
    className: "routex-marker",
    iconSize: [0, 0],
    html: `<div class="rx-fleet-driver ${stale ? "is-stale" : ""} ${selected ? "is-selected" : ""}"><span class="rx-dot rx-pin-dot"></span><span class="rx-label">${esc(name)}</span></div>`,
  });
const orderIcon = (status) =>
  L.divIcon({
    className: "routex-marker",
    iconSize: [0, 0],
    html: `<div class="rx-order ${status === "IN_TRANSIT" ? "" : "rx-assigned"}"><span>${PARCEL}</span></div>`,
  });

const Fit = ({ points, fallback }) => {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(3)},${p.lng.toFixed(3)}`).join("|");
  useEffect(() => {
    if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15);
    else if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 16 });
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

/**
 * Fleet live map. `drivers`: [{ id, name, live }] where live is the socket
 * entry ({ location, status }). The selected driver's active orders are
 * pinned at their drop-offs; a road route is drawn only when an order
 * carries one from the backend (the fleet channel sends positions only).
 */
const FleetLiveMap = ({ drivers, selectedId, onSelect, orders = [], country, className = "", children }) => {
  const onMap = drivers.filter((d) => d.live?.location);
  const selected = onMap.find((d) => d.id === selectedId) || null;
  const pins = orders.filter((o) => o.coords);
  const routes = orders.map((o) => o.tracking?.route).filter(Boolean);
  const points = selected ? [selected.live.location, ...pins.map((o) => o.coords)] : pins.length && !onMap.length ? pins.map((o) => o.coords) : onMap.map((d) => d.live.location);
  const fallback = COUNTRY_VIEWS[country] || WORLD_VIEW;

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <MapContainer center={fallback.center} zoom={fallback.zoom} zoomControl={false} scrollWheelZoom className="routex-map h-full w-full" attributionControl>
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <Fit points={points} fallback={fallback} />
        <Zoom />
        {routes.map((r, i) => (
          <Polyline key={i} positions={r.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#6CC000", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" }} />
        ))}
        {pins.map((o) => (
          <Marker key={o.id} position={[o.coords.lat, o.coords.lng]} icon={orderIcon(o.status)} keyboard={false} interactive={false} />
        ))}
        {onMap.map((d) => (
          <Marker
            key={d.id}
            position={[d.live.location.lat, d.live.location.lng]}
            icon={driverIcon(d.name.split(" ")[0], d.live.status === "STALE", d.id === selectedId)}
            zIndexOffset={d.id === selectedId ? 2000 : 1000}
            eventHandlers={onSelect ? { click: () => onSelect(d.id) } : undefined}
            title={d.name}
            alt={d.name}
          />
        ))}
      </MapContainer>
      {children}
    </div>
  );
};

export default FleetLiveMap;
