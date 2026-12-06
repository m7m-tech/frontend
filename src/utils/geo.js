const valid = (lat, lng) =>
  Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && !(lat === 0 && lng === 0);

const fromObject = (o) => {
  if (!o || typeof o !== "object") return null;
  // GeoJSON Point: coordinates are [lng, lat].
  if (o.type === "Point" && Array.isArray(o.coordinates)) {
    const [lng, lat] = o.coordinates.map(Number);
    return valid(lat, lng) ? { lat, lng } : null;
  }
  const lat = Number(o.latitude ?? o.lat);
  const lng = Number(o.longitude ?? o.lng ?? o.lon);
  return valid(lat, lng) ? { lat, lng } : null;
};

// Returns the first real coordinate pair found among the given sources, or
// null. Never fabricates a position from text such as an address.
export const extractCoords = (...sources) => {
  for (const s of sources) {
    const c = fromObject(s);
    if (c) return c;
  }
  return null;
};

// Country-level framing for the countries the registration form offers.
// Used only when the company has no stored coordinates, and the map labels
// it as a country overview — not as the company's service area.
export const COUNTRY_VIEWS = {
  "Saudi Arabia": { center: [23.9, 45.1], zoom: 5 },
  "United Arab Emirates": { center: [24.3, 54.4], zoom: 7 },
  Qatar: { center: [25.3, 51.2], zoom: 9 },
  Kuwait: { center: [29.3, 47.8], zoom: 8 },
  Bahrain: { center: [26.07, 50.55], zoom: 10 },
  Oman: { center: [21.5, 56.5], zoom: 6 },
};

export const WORLD_VIEW = { center: [20, 10], zoom: 2 };

// ---- Routes ---------------------------------------------------------------

// Google/OSRM encoded polyline (precision 5) -> [{ lat, lng }].
export const decodePolyline = (str) => {
  const out = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const axis of [0, 1]) {
      let shift = 0, result = 0, b;
      do {
        b = str.charCodeAt(i++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20 && i < str.length);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (axis === 0) lat += d;
      else lng += d;
    }
    out.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return out;
};

const toPoints = (v) => {
  if (!v) return null;
  if (typeof v === "string") return v.length > 1 ? decodePolyline(v) : null;
  if (v.type === "LineString" && Array.isArray(v.coordinates)) return v.coordinates.map(([lng, lat]) => ({ lat: Number(lat), lng: Number(lng) }));
  if (Array.isArray(v)) return v.map((p) => (Array.isArray(p) ? { lat: Number(p[0]), lng: Number(p[1]) } : fromObject(p)));
  return null;
};

/**
 * First usable road route among the sources, as [{ lat, lng }], or null.
 * Accepts a GeoJSON LineString, an array of [lat, lng] / {lat, lng} points,
 * or an encoded polyline string. Only ever reads what the backend sent.
 */
export const readRoute = (...sources) => {
  for (const s of sources) {
    const pts = toPoints(s)?.filter((p) => p && valid(p.lat, p.lng));
    if (pts && pts.length >= 2) return pts;
  }
  return null;
};

// ---- Measuring along a road route ---------------------------------------
// The route itself comes from the backend (OSRM); these only measure along
// it, so every distance below follows the streets the line follows.

const R = 6371000;
const rad = (d) => (d * Math.PI) / 180;
const metres = (a, b) => {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

/** Length of a polyline in metres. */
export const routeLength = (pts) => {
  let m = 0;
  for (let i = 1; i < (pts?.length || 0); i++) m += metres(pts[i - 1], pts[i]);
  return m;
};

/**
 * Closest point on the route to `pos`: the segment it falls on, the point
 * itself, how far along the route it is (m) and how far off the route.
 */
export const snapToRoute = (pts, pos) => {
  if (!pts?.length || !pos) return null;
  const kx = Math.cos(rad(pos.lat)); // local flat projection, fine at city scale
  let best = null;
  let along = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const ax = a.lng * kx, ay = a.lat, bx = b.lng * kx, by = b.lat, px = pos.lng * kx, py = pos.lat;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    const point = { lat: a.lat + (b.lat - a.lat) * t, lng: a.lng + (b.lng - a.lng) * t };
    const off = metres(point, pos);
    const seg = metres(a, b);
    if (!best || off < best.offM) best = { index: i, point, offM: off, alongM: along + seg * t };
    along += seg;
  }
  return best;
};

/** Splits the route where `pos` sits: the part already driven and the part left. */
export const splitRoute = (pts, pos) => {
  const s = snapToRoute(pts, pos);
  if (!s) return { traveled: [], remaining: pts || [], snap: null };
  return { traveled: [...pts.slice(0, s.index), s.point], remaining: [s.point, ...pts.slice(s.index)], snap: s };
};

export const formatDistance = (m) => (m == null ? null : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(50, Math.round(m / 50) * 50)} m`);
