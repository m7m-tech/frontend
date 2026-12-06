import api, { readTokens } from "../api/axios";
import { unwrap } from "../api/envelope";
import { ROLES } from "../utils/roles";

// Postman "1. Auth". Every call goes through the shared client so errors
// arrive as ApiError with a readable message.

const compact = (obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ""));

/** POST /auth/login → { user, tokens } */
export const loginRequest = async ({ email, password, rememberMe, fcmToken }) => {
  const { data } = await api.post("/auth/login", compact({ email, password, rememberMe: Boolean(rememberMe), fcmToken }));
  const body = unwrap(data);
  return { body, user: body?.user || null, tokens: readTokens(body) };
};

/**
 * POST /auth/google. For an existing account only idToken + platform are
 * needed; a first-time sign-up also carries the role and its company fields.
 */
export const googleAuthRequest = async ({ idToken, role, details = {}, fcmToken }) => {
  const payload = { idToken, platform: "WEB", fcmToken };
  if (role === ROLES.SMALL_BUSINESS) {
    Object.assign(payload, { role, businessName: details.businessName, registrationNumber: details.registrationNumber });
  } else if (role === ROLES.FLEET_OWNER) {
    Object.assign(payload, {
      role,
      companyName: details.companyName,
      registrationNumber: details.registrationNumber,
      tgaLicenseNumber: details.tgaLicenseNumber,
      tgaLicenseExpiryDate: details.tgaLicenseExpiryDate,
    });
  }
  // Only the documented fields: phone / country / hearAboutUs go through
  // PATCH /auth/profile once the account exists (see AuthContext).
  const { data } = await api.post("/auth/google", compact(payload));
  const body = unwrap(data);
  return { body, user: body?.user || null, tokens: readTokens(body) };
};

/**
 * POST /auth/register — multipart/form-data. Field set depends on the role:
 * SMALL_BUSINESS → businessName (+ registrationNumber)
 * FLEET_OWNER    → companyName, registrationNumber, tgaLicenseNumber, tgaLicenseExpiryDate
 */
export const registerRequest = async (values) => {
  const form = new FormData();
  const common = {
    firstName: values.firstName,
    lastName: values.lastName,
    email: values.email,
    phone: values.phone,
    password: values.password,
    country: values.country,
    hearAboutUs: values.hearAboutUs,
    role: values.role,
    registrationNumber: values.registrationNumber,
    fcmToken: values.fcmToken,
  };
  const roleFields =
    values.role === ROLES.FLEET_OWNER
      ? {
          companyName: values.companyName,
          tgaLicenseNumber: values.tgaLicenseNumber,
          tgaLicenseExpiryDate: values.tgaLicenseExpiryDate,
        }
      : { businessName: values.businessName };

  Object.entries(compact({ ...common, ...roleFields })).forEach(([k, v]) => form.append(k, v));
  if (values.profileImage instanceof File) form.append("profileImage", values.profileImage);

  const { data } = await api.post("/auth/register", form);
  return unwrap(data);
};

/** POST /auth/verify-otp — activates a newly registered account. */
export const verifyAccountOtp = async ({ email, otp }) => {
  const { data } = await api.post("/auth/verify-otp", { email, otp });
  const body = unwrap(data);
  return { body, user: body?.user || null, tokens: readTokens(body) };
};

/** POST /auth/forgot-password — emails a reset OTP. */
export const forgotPassword = async (email) => {
  const { data } = await api.post("/auth/forgot-password", { email });
  return unwrap(data);
};

/** POST /auth/verify-reset-otp → { resetToken } */
export const verifyResetOtp = async ({ email, otp }) => {
  const { data } = await api.post("/auth/verify-reset-otp", { email, otp });
  const body = unwrap(data);
  return body?.resetToken || body?.tokens?.resetToken || null;
};

/** POST /auth/reset-password */
export const resetPassword = async ({ resetToken, newPassword, confirmPassword }) => {
  const { data } = await api.post("/auth/reset-password", { resetToken, newPassword, confirmPassword });
  return unwrap(data);
};

/** GET /auth/me */
export const getMe = async ({ signal } = {}) => {
  const { data } = await api.get("/auth/me", { signal, skipAuthRedirect: true });
  return unwrap(data);
};

/**
 * POST /auth/logout (Bearer, no body) — best effort; the local session ends
 * regardless. The token is read now and sent explicitly: axios runs request
 * interceptors asynchronously, so by the time the shared one would read
 * localStorage the session has already been cleared and the call went out
 * without Authorization (401).
 */
export const logoutRequest = (accessToken) => {
  if (!accessToken) return Promise.resolve(null);
  return api
    .post("/auth/logout", null, {
      skipAuth: true,
      skipAuthRedirect: true,
      timeout: 8000,
      headers: { Authorization: `Bearer ${accessToken}` },
    })
    .catch(() => null);
};
