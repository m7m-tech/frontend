import { extractCoords } from "../utils/geo";

// Account details come from GET /auth/me (owned by AuthContext). The store /
// company profile is a separate object on the user; every reader here
// accepts the shapes the backend has used for it.
const COMPANY_ID_KEY = "smartroute-company-id"; // written by AuthContext

// Approval states that belong on the review screen.
export const NON_APPROVED_STATUSES = new Set(["PENDING", "REJECTED", "SUSPENDED"]);

const PROFILE_KEYS = ["companyProfile", "businessProfile", "storeProfile", "company", "business", "store"];

export const profileOf = (user) => {
  for (const key of PROFILE_KEYS) {
    if (user?.[key] && typeof user[key] === "object") return user[key];
  }
  return null;
};

export const readCompanyId = (user) => localStorage.getItem(COMPANY_ID_KEY) || user?.companyId || profileOf(user)?.id || null;

const imageOf = (o) => o?.logoUrl || o?.logo || o?.profileImageUrl || o?.profileImage || o?.imageUrl || o?.avatarUrl || null;

/** Everything the shell and settings show about the signed-in account. */
export const readAccount = (user) => {
  const p = profileOf(user) || {};
  const location = p.location || {};
  return {
    name: p.businessName || p.companyName || p.name || user?.businessName || user?.companyName || null,
    logo: imageOf(p) || imageOf(user),
    registrationNumber: p.registrationNumber || user?.registrationNumber || null,
    tgaLicenseNumber: p.tgaLicenseNumber || null,
    tgaLicenseExpiryDate: p.tgaLicenseExpiryDate || null,
    status: p.status || user?.status || null,
    approvedAt: p.approvedAt || p.reviewedAt || (p.status === "APPROVED" ? p.updatedAt : null) || null,
    country: p.country || user?.country || null,
    address: p.address || location.address || null,
    city: p.city || p.region || null,
    joinCode: p.joinCode || p.inviteCode || p.code || null,
    joinCodeEnabled: p.joinCodeEnabled ?? p.codeEnabled ?? null,
    coords: extractCoords(p, location, user?.location),
  };
};

export const displayName = (user) =>
  [user?.firstName, user?.lastName].filter(Boolean).join(" ") || user?.name || user?.fullName || user?.email || "Account";

export const userAvatar = (user) => imageOf(user);

export const initialsOf = (name = "") =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join("") || "RX";
