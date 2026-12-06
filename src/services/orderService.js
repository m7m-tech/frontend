import api from "../api/axios";
import { fetchAllPages, unwrap } from "../api/envelope";
import { extractCoords, readRoute } from "../utils/geo";

// Postman "5. Orders" (store side) + "3. Fleet owner".
//   POST  /orders                      { customerName, customerPhone, items[{productId,quantity}], address,
//                                        region?, latitude?, longitude?, source? } — no coords → geocoded
//   GET   /orders?page&limit           store orders
//   GET   /orders/:orderId             details
//   GET   /orders/:orderId/delivery-proof
//   PATCH /orders/status               { orderId, status }
//   PATCH /orders/cancel               { orderId, reason }
//   PATCH /orders/customer-name        { orderId, customerName?, customerPhone?, address?, region? }
//   PATCH /orders/assign-driver        { orderId, driverId }  (driverId from POST /routing/best-driver)
//   GET   /fleet/orders?page&limit     fleet owner

export const ORDER_STATUSES = ["PENDING", "ASSIGNED", "IN_TRANSIT", "DELIVERED", "NEEDS_REVIEW", "CANCELLED"];

// Failed-delivery values aren't in the documented enum; they're recognised
// in case the backend reports one, so the "Couldn't deliver" view stays truthful.
export const FAILED_STATUSES = ["FAILED", "DELIVERY_FAILED", "UNDELIVERED", "RETURNED"];

export const CANCELLABLE = ["PENDING", "ASSIGNED"];
export const EDITABLE = ["PENDING", "ASSIGNED", "NEEDS_REVIEW"];

const personName = (p) => {
  if (!p || typeof p !== "object") return typeof p === "string" ? p : null;
  return p.name || p.fullName || [p.firstName, p.lastName].filter(Boolean).join(" ") || null;
};

const num = (v) => (v === null || v === undefined || v === "" || isNaN(v) ? null : Number(v));

const firstOf = (...values) => values.find((v) => v !== undefined && v !== null && v !== "") ?? null;

const normalizeItem = (it) => ({
  id: it?.id ?? null,
  productId: it?.productId ?? it?.product?.id ?? null,
  name: it?.product?.name || it?.productName || it?.name || null,
  quantity: num(it?.quantity) ?? 1,
  unitPrice: num(firstOf(it?.unitPrice, it?.price, it?.product?.price)),
});

// Live position of the driver, if the order response carries one. The API
// has no separate read endpoint for live tracking (its tracking service is
// internal), so this only lights up when GET /orders/:id includes it.
const readTracking = (o, driver) => {
  const t = o?.tracking || o?.liveTracking || null;
  const sources = [t?.location, t, o?.driverLocation, o?.currentLocation, o?.lastLocation, o?.liveLocation, driver?.currentLocation, driver?.lastLocation, driver?.location];
  const src = sources.find((s) => extractCoords(s));
  const metres = (...vals) => {
    const v = vals.find((x) => x !== undefined && x !== null && x !== "" && !isNaN(x));
    return v === undefined ? null : Number(v);
  };
  const km = metres(o?.distanceKm, o?.remainingDistanceKm, t?.distanceKm);
  const route = t?.route || o?.route || null;
  return {
    // Road route driver → customer as computed by the backend routing engine
    // (GeoJSON LineString, [lat,lng] pairs or an encoded polyline). Never
    // invented here: no route from the backend means no line on the map.
    route: readRoute(route?.geometry, route?.coordinates, route?.polyline, route, t?.routeGeometry, t?.polyline, o?.routeGeometry, o?.routePolyline, o?.polyline, o?.encodedPath),
    driver: src ? extractCoords(src) : null,
    at: src?.recordedAt || src?.timestamp || src?.updatedAt || src?.createdAt || o?.driverLocationUpdatedAt || t?.updatedAt || null,
    heading: metres(src?.heading, src?.bearing),
    distanceM:
      metres(t?.distanceMeters, t?.remainingDistanceMeters, route?.distanceMeters, route?.distance, o?.remainingDistanceMeters, o?.distanceMeters, o?.distance_m, o?.routeDistanceMeters) ??
      (km != null ? km * 1000 : null),
    etaSec: metres(t?.etaSeconds, t?.remainingSeconds, route?.durationSeconds, route?.duration, o?.etaSeconds, o?.remainingSeconds, o?.durationSeconds, o?.routeDurationSeconds),
  };
};

export const normalizeOrder = (o) => {
  const id = o?.id ?? o?._id ?? o?.orderId ?? null;
  const driver = o?.driver || o?.assignedDriver || null;
  const company = o?.fleetCompany || o?.deliveryCompany || o?.company || driver?.company || null;
  const store = o?.store || o?.business || o?.businessProfile || null;
  const items = (Array.isArray(o?.items) ? o.items : Array.isArray(o?.orderItems) ? o.orderItems : []).map(normalizeItem);
  const itemsTotal = items.reduce((sum, it) => sum + (it.unitPrice ?? 0) * it.quantity, 0);
  const status = typeof o?.status === "string" ? o.status.toUpperCase() : null;

  return {
    id,
    reference: o?.orderNumber || o?.reference || o?.code || (id ? `#${String(id).slice(0, 8).toUpperCase()}` : "—"),
    customerName: o?.customerName || personName(o?.customer) || null,
    customerPhone: o?.customerPhone || o?.customer?.phone || null,
    address: o?.address || o?.deliveryAddress || o?.customerAddress || o?.destination?.address || null,
    region: o?.region || o?.area || o?.district || null,
    notes: o?.notes || o?.driverNotes || null,
    source: o?.source || null,
    status,
    payment: o?.paymentMethod || o?.paymentStatus || o?.payment || null,
    createdAt: o?.createdAt || o?.created_at || null,
    updatedAt: o?.updatedAt || o?.updated_at || null,
    assignedAt: o?.assignedAt || null,
    pickedUpAt: o?.pickedUpAt || o?.startedAt || o?.inTransitAt || null,
    deliveredAt: o?.deliveredAt || o?.completedAt || (status === "DELIVERED" ? o?.updatedAt : null) || null,
    cancelledAt: o?.cancelledAt || null,
    reason: o?.cancellationReason || o?.cancelReason || o?.failureReason || o?.rejectionReason || o?.reason || null,
    driverId: o?.driverId || driver?.id || null,
    driverName: o?.driverName || personName(driver),
    driverPhone: driver?.phone || null,
    partnerName: company?.companyName || company?.name || null,
    // The business that sent the order (what a delivery company sees).
    storeId: o?.storeId || o?.businessId || store?.id || null,
    storeName: o?.storeName || o?.businessName || store?.businessName || store?.name || null,
    storeArea: store?.region || store?.city || store?.address || null,
    itemCount: items.reduce((sum, it) => sum + (it.quantity || 0), 0),
    acceptedAt: o?.acceptedAt || o?.driverAcceptedAt || null,
    batchId: o?.batchId || o?.batch?.id || o?.deliveryBatchId || null,
    partnerPhone: company?.phone || null,
    eta: o?.eta || o?.estimatedDeliveryTime || o?.estimatedArrival || null,
    total: num(firstOf(o?.totalAmount, o?.totalPrice, o?.total)) ?? (items.length ? itemsTotal : null),
    items,
    // Customer pin — set by the backend from the address (geocoded) when the
    // order is created without coordinates.
    coords: extractCoords(o, o?.location, o?.deliveryLocation, o?.destination, o?.coordinates),
    pickupCoords: extractCoords(o?.pickupLocation, o?.store, o?.store?.location, o?.business, o?.business?.location, o?.businessProfile),
    tracking: readTracking(o, driver),
    raw: o,
  };
};

export const fetchAllOrders = async ({ signal } = {}) => {
  const result = await fetchAllPages("/orders", {}, { signal });
  return { ...result, items: result.items.map(normalizeOrder) };
};

export const fetchFleetOrders = async ({ signal } = {}) => {
  const result = await fetchAllPages("/fleet/orders", {}, { signal });
  return { ...result, items: result.items.map(normalizeOrder) };
};

export const getOrder = async (orderId) => {
  const { data } = await api.get(`/orders/${orderId}`);
  return normalizeOrder(unwrap(data));
};

export const createOrder = async ({ customerName, customerPhone, items, address, region, latitude, longitude }) => {
  const body = { customerName, customerPhone, items, address, source: "MANUAL" };
  if (region) body.region = region;
  if (Number.isFinite(latitude) && Number.isFinite(longitude)) Object.assign(body, { latitude, longitude });
  const { data } = await api.post("/orders", body);
  return normalizeOrder(unwrap(data));
};

/** ASSIGNED → PENDING takes the driver off the order (Postman: "back to PENDING"). */
export const removeDriver = async ({ orderId }) => {
  const { data } = await api.patch("/orders/status", { orderId, status: "PENDING" });
  return unwrap(data);
};

export const updateOrderStatus = async ({ orderId, status }) => {
  const { data } = await api.patch("/orders/status", { orderId, status });
  return unwrap(data);
};

export const cancelOrder = async ({ orderId, reason }) => {
  const { data } = await api.patch("/orders/cancel", { orderId, reason });
  return unwrap(data);
};

export const editOrder = async ({ orderId, ...changes }) => {
  const body = { orderId };
  for (const key of ["customerName", "customerPhone", "address", "region"]) {
    if (changes[key] !== undefined) body[key] = changes[key];
  }
  const { data } = await api.patch("/orders/customer-name", body);
  return unwrap(data);
};

export const assignDriver = async ({ orderId, driverId }) => {
  const { data } = await api.patch("/orders/assign-driver", { orderId, driverId });
  return unwrap(data);
};

// The proof response shape isn't documented: accept a URL, a data URL or raw
// base64 under the usual names.
const PROOF_KEYS = ["proofUrl", "deliveryProofUrl", "photoUrl", "imageUrl", "url", "proof", "photo", "image", "base64"];

export const getDeliveryProof = async (orderId) => {
  const { data } = await api.get(`/orders/${orderId}/delivery-proof`);
  const body = unwrap(data);
  const raw = typeof body === "string" ? body : PROOF_KEYS.map((k) => body?.[k]).find((v) => typeof v === "string" && v.trim());
  if (!raw) return null;
  const src = /^(https?:|data:|blob:)/.test(raw) ? raw : `data:image/jpeg;base64,${raw}`;
  return { src, takenAt: body?.createdAt || body?.deliveredAt || null };
};
