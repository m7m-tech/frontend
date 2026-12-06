import React, { useEffect } from "react";
import { MapContainer, Marker, Polyline, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { formatDistance } from "../../utils/geo";

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const shopIcon = L.divIcon({ className: "routex-marker", iconSize: [0, 0], html: '<div class="rx-pin rx-shop"><span class="rx-dot"></span><span class="rx-label rx-right">Your shop</span></div>' });
const stopIcon = (n, mine) =>
  L.divIcon({ className: "routex-marker", iconSize: [0, 0], html: `<div class="rx-stop ${mine ? "is-done" : ""}"><span>${Number(n) || ""}</span></div>` });

const Fit = ({ points }) => {
  const map = useMap();
  const key = points.map((p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    const fit = () => {
      map.invalidateSize(); // the map often mounts inside a dialog still sizing itself
      if (points.length === 1) map.setView([points[0].lat, points[0].lng], 15);
      else if (points.length > 1) map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 16 });
    };
    fit();
    const t = setTimeout(fit, 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, key]);
  return null;
};

export const routeSummary = (route, count) =>
  [
    count != null && `${count} stop${count === 1 ? "" : "s"}`,
    route?.distanceM != null && `${formatDistance(route.distanceM)} by road`,
    route?.durationSec != null && `about ${Math.max(1, Math.round(route.durationSec / 60))} min driving`,
  ]
    .filter(Boolean)
    .join(" · ");

/**
 * The route RouteX worked out for a batch: from the shop through every
 * drop-off in order, along the roads (the backend's OSRM geometry).
 */
const BatchRouteMap = ({ route, highlightOrderId, className = "" }) => {
  if (!route || (!route.path && !route.stops.length)) return null;
  const points = [route.start, ...route.stops.map((s) => s.coords), ...(route.path || [])].filter(Boolean);
  return (
    <div className={`relative overflow-hidden rounded-xl border border-line ${className}`}>
      <MapContainer center={[points[0].lat, points[0].lng]} zoom={14} scrollWheelZoom={false} className="routex-map h-full w-full" attributionControl>
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <Fit points={points} />
        {route.path && (
          <>
            <Polyline positions={route.path.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#141414", weight: 8, opacity: 0.12, lineCap: "round", lineJoin: "round" }} />
            <Polyline positions={route.path.map((p) => [p.lat, p.lng])} pathOptions={{ color: "#6CC000", weight: 5, opacity: 0.95, lineCap: "round", lineJoin: "round" }} />
          </>
        )}
        {route.start && <Marker position={[route.start.lat, route.start.lng]} icon={shopIcon} keyboard={false} interactive={false} />}
        {route.stops.map((s, i) => (
          <Marker key={s.orderId || i} position={[s.coords.lat, s.coords.lng]} icon={stopIcon(i + 1, s.orderId === String(highlightOrderId))} keyboard={false} interactive={false} />
        ))}
      </MapContainer>
    </div>
  );
};

export default BatchRouteMap;
