import api from "../api/axios";
import { extractList, extractTotal, fetchAllPages, unwrap } from "../api/envelope";

// Postman "2. Companies, Businesses & Driver membership", "3. Fleet owner -
// drivers" and "7. Routing" — the account-level endpoints the web app uses.

/** PATCH /businesses/me/location — the store's pickup point (SMALL_BUSINESS). */
export const updateStoreLocation = async ({ latitude, longitude, address }) => {
  const { data } = await api.patch("/businesses/me/location", { latitude, longitude, address });
  return unwrap(data);
};

/** PATCH /companies/me/location — head office (FLEET_OWNER). */
export const updateCompanyLocation = async ({ latitude, longitude, address }) => {
  const { data } = await api.patch("/companies/me/location", { latitude, longitude, address });
  return unwrap(data);
};

/** POST /companies/me/code/regenerate → { joinCode } (FLEET_OWNER). */
export const regenerateJoinCode = async () => {
  const { data } = await api.post("/companies/me/code/regenerate");
  const body = unwrap(data);
  return body?.joinCode || body?.code || null;
};

/** PATCH /companies/me/code { enabled } (FLEET_OWNER). */
export const setJoinCodeEnabled = async (enabled) => {
  const { data } = await api.patch("/companies/me/code", { enabled });
  return unwrap(data);
};

// ---- Fleet owner: drivers ------------------------------------------------

const personName = (p) => [p?.firstName, p?.lastName].filter(Boolean).join(" ") || p?.name || p?.fullName || null;

export const normalizeDriver = (d) => {
  const u = d?.user || d?.driver || {};
  return {
    // Status / vehicle routes take the driver *profile* id.
    id: d?.id ?? d?.driverProfileId ?? null,
    userId: d?.userId || u?.id || null,
    name: personName(d) || personName(u) || d?.email || u?.email || "Driver",
    email: d?.email || u?.email || null,
    phone: d?.phone || u?.phone || null,
    status: (d?.status || d?.membershipStatus || "").toUpperCase() || null,
    vehicleType: d?.vehicleType || d?.vehicle?.type || null,
    vehicleNumber: d?.vehicleNumber || d?.vehicle?.number || null,
    joinedAt: d?.approvedAt || d?.reviewedAt || d?.joinedAt || d?.createdAt || null,
    requestedAt: d?.createdAt || null,
    avatar: d?.profileImageUrl || d?.profileImage || u?.profileImageUrl || u?.profileImage || u?.avatarUrl || null,
    licenseExpiry: d?.licenseExpiryDate || d?.licenceExpiryDate || null,
    rejectionReason: d?.rejectionReason || null,
  };
};

/** GET /owner/drivers?status&page&limit */
export const listFleetDrivers = async ({ status, page = 1, limit = 20, signal } = {}) => {
  const params = { page, limit };
  if (status) params.status = status;
  const { data } = await api.get("/owner/drivers", { params, signal });
  return { items: extractList(data).map(normalizeDriver), total: extractTotal(data) };
};

/** Every driver with one membership status, across all pages. */
export const listAllFleetDrivers = async ({ status, signal } = {}) => {
  const result = await fetchAllPages("/owner/drivers", status ? { status } : {}, { signal });
  return { ...result, items: result.items.map(normalizeDriver) };
};

/** PATCH /owner/drivers/:id/status { status, rejectionReason? } */
export const setDriverStatus = async ({ driverId, status, rejectionReason }) => {
  const body = { status };
  if (status !== "APPROVED") body.rejectionReason = rejectionReason;
  const { data } = await api.patch(`/owner/drivers/${driverId}/status`, body);
  return unwrap(data);
};

/** PATCH /owner/drivers/:id/vehicle { vehicleType, vehicleNumber } */
export const setDriverVehicle = async ({ driverId, vehicleType, vehicleNumber }) => {
  const { data } = await api.patch(`/owner/drivers/${driverId}/vehicle`, { vehicleType, vehicleNumber });
  return unwrap(data);
};

// ---- Routing --------------------------------------------------------------

// The gateway rejects a larger limit with 400 "limit must not be greater than 10".
export const BEST_DRIVER_MAX = 10;

// Without ringSize the server only looks in a small area around the shop and
// usually finds nobody; 10 is what returns drivers in Postman.
export const BEST_DRIVER_RING = 10;

/** POST /routing/best-driver { ringSize, limit } — needs the store location set first. */
export const findBestDrivers = async ({ ringSize = BEST_DRIVER_RING, limit = BEST_DRIVER_MAX } = {}) => {
  const body = { ringSize, limit: Math.min(Math.max(1, limit), BEST_DRIVER_MAX) };
  const { data } = await api.post("/routing/best-driver", body);
  // The response shape isn't documented: accept a bare list, the usual list
  // keys, candidate/driver keys (also nested one level), or a single driver.
  const body0 = unwrap(data);
  const KEYS = ["candidates", "drivers", "bestDrivers", "nearbyDrivers", "results", "items"];
  const pick = (o) => (o && typeof o === "object" ? KEYS.map((k) => o[k]).find(Array.isArray) : null);
  let items = extractList(data);
  if (!items.length) items = pick(body0) || pick(body0?.result) || pick(body0?.data) || [];
  if (!items.length && body0 && !Array.isArray(body0) && (body0.driverId || body0.driver || body0.userId)) items = [body0];
  return items.map((c) => ({
    driverId: c?.driverId || c?.userId || c?.driver?.userId || c?.id,
    name: personName(c) || personName(c?.driver) || personName(c?.user) || "Driver",
    vehicleType: c?.vehicleType || c?.driver?.vehicleType || null,
    companyName: c?.companyName || c?.company?.companyName || c?.fleetCompany?.companyName || null,
    distanceM: c?.distanceMeters ?? c?.distance_m ?? c?.distance ?? null,
    etaSec: c?.etaSeconds ?? c?.eta_sec ?? c?.durationSeconds ?? null,
    lastSeenAt: c?.lastPingAt ?? c?.lastSeenAt ?? null,
  }));
};

// ---- WhatsApp -------------------------------------------------------------

/** POST /whatsapp/send-message { to, message } — `to` is digits only (8-15), no "+". */
export const sendWhatsAppMessage = async ({ to, message }) => {
  const { data } = await api.post("/whatsapp/send-message", { to: String(to).replace(/\D/g, ""), message });
  return unwrap(data);
};
