import React, { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const TILE_URL = import.meta.env.VITE_MAP_TILE_URL || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_TILE_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

// Jeddah — used only to frame the map until a pin is placed.
export const DEFAULT_CENTER = { lat: 21.5433, lng: 39.1728 };
// Street level, so the pin sits on a visible building / door.
export const PIN_ZOOM = 17;

const pinIcon = L.divIcon({
  className: "routex-marker",
  iconSize: [34, 34],
  iconAnchor: [17, 17],
  html: '<div style="width:34px;height:34px;border-radius:9999px;background:#8FE600;display:grid;place-items:center;box-shadow:0 4px 12px rgba(0,0,0,.2)"><div style="width:14px;height:14px;border-radius:9999px;background:#222;border:3px solid #fff"></div></div>',
});

const ClickToPlace = ({ onChange }) => {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
};

const Recenter = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lng], Math.max(map.getZoom(), zoom));
  }, [map, center, zoom]);
  return null;
};

/** Small map where the user drops / drags the delivery pin. */
const PinMap = ({ value, onChange, center = DEFAULT_CENTER, className = "", recenterOn, pinZoom = 15 }) => {
  const handlers = useMemo(
    () => ({
      dragend: (e) => {
        const { lat, lng } = e.target.getLatLng();
        onChange({ lat, lng });
      },
    }),
    [onChange]
  );

  return (
    <div className={`overflow-hidden rounded-xl border border-line ${className}`}>
      <MapContainer
        center={[(value || center).lat, (value || center).lng]}
        zoom={value ? pinZoom : 12}
        scrollWheelZoom={false}
        className="routex-map h-full w-full"
        attributionControl
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <ClickToPlace onChange={onChange} />
        <Recenter center={recenterOn} zoom={pinZoom} />
        {value && <Marker position={[value.lat, value.lng]} draggable icon={pinIcon} eventHandlers={handlers} keyboard={false} />}
      </MapContainer>
    </div>
  );
};

export default PinMap;
