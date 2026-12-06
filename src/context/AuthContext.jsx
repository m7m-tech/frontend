import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { tokenStore } from "../api/axios";
import {
  getMe,
  googleAuthRequest,
  loginRequest,
  logoutRequest,
  registerRequest,
  verifyAccountOtp,
} from "../services/authService";
import { updateProfile } from "../services/profileService";
import { clearFcmToken, fcmTokenForAuth } from "../config/messaging";
import { closeAllChannels } from "../services/liveTracking";

const AuthContext = createContext(null);

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const USER_KEY = "smartroute-user";
const AUTH_KEY = "smartroute-authenticated";
const EXPIRY_KEY = "smartroute-auth-expiry";
const COMPANY_ID_KEY = "smartroute-company-id";

// The account's own profile row (store or fleet company) is separate from the
// user row — company_profiles.id is NOT user.id — so only explicit
// profile-shaped fields are trusted here.
const PROFILE_KEYS = ["companyProfile", "businessProfile", "storeProfile", "company", "business", "store"];

const profileOf = (payload) => {
  if (!payload || typeof payload !== "object") return null;
  for (const key of PROFILE_KEYS) {
    if (payload[key] && typeof payload[key] === "object") return payload[key];
    if (payload.user?.[key] && typeof payload.user[key] === "object") return payload.user[key];
  }
  return null;
};

const extractCompanyId = (payload) =>
  payload?.companyId || payload?.businessId || payload?.storeId || payload?.user?.companyId || profileOf(payload)?.id || null;

const decodeJwtClaims = (token) => {
  try {
    return JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
  } catch {
    return null;
  }
};

// Approval status (PENDING / APPROVED / REJECTED / SUSPENDED) lives on the
// store or company profile; some responses also surface it on the user.
const extractAccountStatus = (payload) => profileOf(payload)?.status || payload?.status || payload?.user?.status || null;

const extractRejectionReason = (payload) =>
  profileOf(payload)?.rejectionReason || payload?.rejectionReason || payload?.user?.rejectionReason || null;

// POST /auth/login and /auth/google take no role: the server signs in
// whatever account the credentials belong to. The login screen's "I'm
// signing in as" choice is enforced here, before any session starts.
// Returns the account's real role when it's the other web account type.
const otherWebRole = (expectRole, rawUser, accessToken) => {
  if (!expectRole) return null;
  const claims = accessToken ? decodeJwtClaims(accessToken) : null;
  const actual = String(rawUser?.role || claims?.role || claims?.user?.role || "").toUpperCase();
  if (!actual || actual === "DRIVER" || actual === "SUPER_ADMIN") return null; // handled by their own screen
  const isFleet = actual === "FLEET_OWNER";
  return isFleet !== (expectRole === "FLEET_OWNER") ? actual : null;
};

const normalizeUser = (raw, { verified } = {}) => {
  if (!raw) return null;
  return {
    ...raw,
    emailVerified: verified ?? raw.isActive ?? raw.emailVerified ?? true,
    status: extractAccountStatus(raw),
    rejectionReason: extractRejectionReason(raw),
  };
};

// Turns any thrown error into the { success:false, message } shape screens use.
const failure = (error, fallback) => ({
  success: false,
  status: error?.status,
  message: error?.message || fallback,
});

// When /auth/google is called without a role for an email that has no
// RouteX account yet, the backend answers with a validation-style error.
const looksLikeMissingAccount = (error) =>
  [400, 404, 409, 422].includes(error?.status) && /role|register|sign\s?up|not\s?found|no account|required|does not exist/i.test(error?.message || "");

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // All callbacks below are stable (empty deps): they read fresh data from
  // storage or the network, never from component state. AccountUnderReview's
  // effect depends on checkCompanyStatus's identity, so an unstable reference
  // would loop requests.
  const clearSession = useCallback(() => {
    setUser(null);
    setIsAuthenticated(false);
    setIsEmailVerified(false);
    [USER_KEY, AUTH_KEY, EXPIRY_KEY, COMPANY_ID_KEY, "resetToken"].forEach((k) => localStorage.removeItem(k));
    sessionStorage.removeItem("resetToken");
    tokenStore.clear();
  }, []);

  const logout = useCallback(() => {
    logoutRequest(tokenStore.access); // token captured before clearSession() wipes it
    clearFcmToken();
    closeAllChannels();
    clearSession();
  }, [clearSession]);

  // Persists a signed-in session from any auth response.
  const startSession = useCallback((rawUser, tokens, { rememberMe = false, verified } = {}) => {
    tokenStore.set(tokens);
    const normalized = normalizeUser(rawUser, { verified }) || {};
    setUser(normalized);
    setIsAuthenticated(Boolean(tokenStore.access));
    setIsEmailVerified(Boolean(normalized.emailVerified));
    localStorage.setItem(USER_KEY, JSON.stringify(normalized));
    localStorage.setItem(AUTH_KEY, String(Boolean(tokenStore.access)));
    localStorage.setItem(EXPIRY_KEY, String(Date.now() + (rememberMe ? SEVEN_DAYS_MS : ONE_DAY_MS)));
    const companyId = extractCompanyId(rawUser) || (tokens?.accessToken && extractCompanyId(decodeJwtClaims(tokens.accessToken)));
    if (companyId) localStorage.setItem(COMPANY_ID_KEY, companyId);
    return normalized;
  }, []);

  /** GET /auth/me — the authoritative user, including live approval status. */
  const fetchCurrentUser = useCallback(async (signal) => {
    if (!tokenStore.access) return null;
    let fresh;
    try {
      fresh = await getMe({ signal });
    } catch (error) {
      if (axios.isCancel(error) || error?.cause?.name === "CanceledError") {
        throw new DOMException("Aborted", "AbortError");
      }
      return null;
    }
    if (!fresh) return null;
    const normalized = normalizeUser(fresh);
    setUser(normalized);
    setIsAuthenticated(true);
    setIsEmailVerified(Boolean(normalized.emailVerified));
    localStorage.setItem(USER_KEY, JSON.stringify(normalized));
    localStorage.setItem(AUTH_KEY, "true");
    const companyId = extractCompanyId(fresh);
    if (companyId) localStorage.setItem(COMPANY_ID_KEY, companyId);
    return normalized;
  }, []);

  // Restore a saved session on load.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      const expiry = Number(localStorage.getItem(EXPIRY_KEY));
      if (saved && tokenStore.access && expiry) {
        if (Date.now() > expiry) clearSession();
        else {
          const parsed = JSON.parse(saved);
          setUser(parsed);
          setIsAuthenticated(localStorage.getItem(AUTH_KEY) === "true");
          setIsEmailVerified(Boolean(parsed?.emailVerified));
        }
      }
    } catch (error) {
      console.error("Failed to restore auth state:", error);
      clearSession();
    } finally {
      setIsLoading(false);
    }
  }, [clearSession]);

  /** POST /auth/login. `email` may also hold a phone number (the field accepts either). */
  const login = useCallback(
    async (email, password, rememberMe = false, { expectRole } = {}) => {
      try {
        const fcmToken = await fcmTokenForAuth();
        const { user: rawUser, tokens } = await loginRequest({ email, password, rememberMe, fcmToken });
        if (!tokens.accessToken) return { success: false, message: "The server didn't return a session. Please try again." };
        const wrongRole = otherWebRole(expectRole, rawUser, tokens.accessToken);
        if (wrongRole) {
          logoutRequest(tokens.accessToken); // don't leave the issued session open
          return { success: false, wrongRole };
        }
        const normalized = startSession(rawUser || { email }, tokens, { rememberMe });
        return { success: true, user: normalized };
      } catch (error) {
        return failure(error, "Invalid credentials or server error");
      }
    },
    [startSession]
  );

  /**
   * POST /auth/google. Without `role` this signs an existing account in; with
   * a role (+ details) it creates the account. `needsSignup` tells the login
   * screen to continue on the sign-up form with the same Google token.
   */
  const googleLogin = useCallback(
    async (idToken, { role, details, expectRole } = {}) => {
      try {
        const fcmToken = await fcmTokenForAuth();
        const { user: rawUser, tokens } = await googleAuthRequest({ idToken, role, details, fcmToken });
        if (!tokens.accessToken) return { success: false, message: "The server didn't return a session. Please try again." };
        const wrongRole = otherWebRole(expectRole, rawUser, tokens.accessToken);
        if (wrongRole) {
          logoutRequest(tokens.accessToken);
          return { success: false, wrongRole };
        }
        let normalized = startSession(rawUser, tokens, { rememberMe: true, verified: true });

        // Fields /auth/google doesn't take are saved on the new profile.
        const extras = details ? { phone: details.phone, country: details.country } : {};
        if (role && Object.values(extras).some(Boolean)) {
          await updateProfile(extras).catch(() => null);
          normalized = (await fetchCurrentUser().catch(() => null)) || normalized;
        }
        return { success: true, user: normalized };
      } catch (error) {
        if (!role && looksLikeMissingAccount(error)) return { success: false, needsSignup: true, message: error.message };
        return failure(error, "Google authentication failed");
      }
    },
    [startSession, fetchCurrentUser]
  );

  /** POST /auth/register (multipart). The account is activated by the emailed OTP. */
  const register = useCallback(async (values) => {
    try {
      const fcmToken = await fcmTokenForAuth();
      const data = await registerRequest({ ...values, fcmToken });
      const companyId = extractCompanyId(data);
      if (companyId) localStorage.setItem(COMPANY_ID_KEY, companyId);
      return { success: true, data };
    } catch (error) {
      if (error?.status === 409) return { success: false, message: "An account with this email or phone number already exists." };
      return failure(error, "Registration failed. Please try again.");
    }
  }, []);

  /** POST /auth/verify-otp — activates the new account; may also sign it in. */
  const verifyEmail = useCallback(
    async (email, otp) => {
      try {
        const { user: rawUser, tokens } = await verifyAccountOtp({ email, otp });
        if (tokens.accessToken) startSession(rawUser || { email }, tokens, { verified: true });
        return { success: true, signedIn: Boolean(tokens.accessToken) };
      } catch (error) {
        return failure(error, "Invalid verification code.");
      }
    },
    [startSession]
  );

  // The API collection has no "resend activation code" endpoint.
  const resendOtp = useCallback(
    async () => ({
      success: false,
      message: "Resending the code isn't available yet. Check your spam folder, or contact support.",
    }),
    []
  );

  /** Live approval status for the account-under-review screen, via GET /auth/me. */
  const checkCompanyStatus = useCallback(
    async (signal) => {
      try {
        const fresh = await fetchCurrentUser(signal);
        if (fresh?.status) return { success: true, status: fresh.status, message: fresh.rejectionReason || undefined };
        return {
          success: false,
          message: fresh ? "Your approval status isn't available yet." : "Couldn't refresh your status right now. Please try again later.",
        };
      } catch (error) {
        if (error.name === "AbortError") throw error;
        return { success: false, message: "Couldn't refresh your status right now. Please try again later." };
      }
    },
    [fetchCurrentUser]
  );

  const value = useMemo(
    () => ({
      user,
      isAuthenticated,
      isEmailVerified,
      isLoading,
      login,
      googleLogin,
      register,
      verifyEmail,
      resendOtp,
      checkCompanyStatus,
      fetchCurrentUser,
      logout,
    }),
    [user, isAuthenticated, isEmailVerified, isLoading, login, googleLogin, register, verifyEmail, resendOtp, checkCompanyStatus, fetchCurrentUser, logout]
  );

  return (
    <AuthContext.Provider value={value}>
      {isLoading ? (
        <div className="grid min-h-dvh place-items-center bg-canvas">
          <div className="flex flex-col items-center gap-3 text-gray">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand/30 border-t-brand" />
            <p className="text-sm font-medium">Loading your session...</p>
          </div>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};

export default AuthContext;
