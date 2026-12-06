// Account types the backend knows (Postman: POST /auth/register `role`).
export const ROLES = {
  SMALL_BUSINESS: "SMALL_BUSINESS",
  FLEET_OWNER: "FLEET_OWNER",
  DRIVER: "DRIVER",
  SUPER_ADMIN: "SUPER_ADMIN",
};

export const isFleetOwner = (user) => user?.role === ROLES.FLEET_OWNER;
export const isDriver = (user) => user?.role === ROLES.DRIVER;
export const isSuperAdmin = (user) => user?.role === ROLES.SUPER_ADMIN;
// Accounts created before roles were split (e.g. legacy DISPATCHER) use the
// store experience.
export const isSmallBusiness = (user) => !isFleetOwner(user) && !isDriver(user) && !isSuperAdmin(user);

/** Landing page inside the app for a signed-in, approved user. */
export const homePathFor = (user) => {
  if (isFleetOwner(user)) return "/fleet";
  if (isDriver(user) || isSuperAdmin(user)) return "/unsupported-account";
  return "/dashboard";
};

/**
 * Where to send a user right after they authenticate: the review screen
 * until their store / company is approved (it reads the live status), then
 * their home page.
 */
export const routeAfterAuth = (user) => {
  if (isDriver(user) || isSuperAdmin(user)) return "/unsupported-account";
  return user?.status === "APPROVED" ? homePathFor(user) : "/account-under-review";
};

const LOGIN_ROLE_KEY = "routex-login-role";
export const rememberedLoginRole = () => {
  try {
    return localStorage.getItem(LOGIN_ROLE_KEY) === ROLES.FLEET_OWNER ? ROLES.FLEET_OWNER : ROLES.SMALL_BUSINESS;
  } catch {
    return ROLES.SMALL_BUSINESS;
  }
};
export const rememberLoginRole = (role) => {
  try {
    localStorage.setItem(LOGIN_ROLE_KEY, role);
  } catch {
    /* storage unavailable */
  }
};

const ROLE_LABELS = {
  SMALL_BUSINESS: "Small business",
  FLEET_OWNER: "Delivery company",
  DRIVER: "Driver",
  SUPER_ADMIN: "Admin",
  DISPATCHER: "Dispatcher",
};

export const roleLabel = (role) => ROLE_LABELS[role] || (role ? role[0] + role.slice(1).toLowerCase().replace(/_/g, " ") : null);

export const VEHICLE_TYPES = ["BIKE", "CAR", "VAN", "TRUCK"];
export const vehicleLabel = (v) => (v ? v[0] + v.slice(1).toLowerCase() : "—");
