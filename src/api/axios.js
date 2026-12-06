import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "https://backend-repo-0y6z.onrender.com";

// ---- Token storage -------------------------------------------------------
// "token" is the access JWT (the key the rest of the app has always read);
// the refresh JWT sits next to it so an expired access token can be renewed.
const ACCESS_KEY = "token";
const REFRESH_KEY = "refreshToken";

export const tokenStore = {
  get access() {
    return localStorage.getItem(ACCESS_KEY);
  },
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  set({ accessToken, refreshToken } = {}) {
    if (accessToken) localStorage.setItem(ACCESS_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  },
  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

// Login / Google / refresh all answer { success, data: { user, tokens } };
// older routes put accessToken at the top level — accept both.
export const readTokens = (data) => {
  const t = data?.tokens || data || {};
  return {
    accessToken: t.accessToken || t.access_token || t.token || null,
    refreshToken: t.refreshToken || t.refresh_token || null,
  };
};

// ---- Client --------------------------------------------------------------
// No default Content-Type on purpose: axios sets application/json for plain
// objects itself, and a JSON default would make it serialise FormData bodies
// (register, profile, proof photos) to JSON instead of sending multipart.
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.access;
  if (token && !config.skipAuth) config.headers.Authorization = `Bearer ${token}`;
  // FormData bodies: axios drops the JSON Content-Type itself in the browser
  // so the multipart boundary is set correctly.
  return config;
});

// AuthContext owns logout; the app layout registers a handler here so a
// session that can't be renewed ends through that same logout.
let unauthorizedHandler = null;
export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;
};

export class ApiError extends Error {
  constructor(message, { status, data, cause } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
    this.cause = cause;
  }
}

export const pickMessage = (data) => {
  const raw = data?.error?.message || data?.message || (typeof data?.error === "string" ? data.error : null);
  if (Array.isArray(raw)) return raw[0];
  return typeof raw === "string" ? raw : null;
};

// One refresh at a time: concurrent 401s all wait on the same request.
let refreshing = null;
export const refreshSession = () => {
  const refreshToken = tokenStore.refresh;
  if (!refreshToken) return Promise.resolve(false);
  if (!refreshing) {
    refreshing = axios
      .post(`${API_BASE_URL}/auth/refresh`, { refreshToken }, { timeout: 20000 })
      .then(({ data }) => {
        const tokens = readTokens(data?.data ?? data);
        if (!tokens.accessToken) return false;
        tokenStore.set(tokens);
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
};

const NO_REFRESH = ["/auth/login", "/auth/google", "/auth/register", "/auth/refresh", "/auth/logout"];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const status = error.response?.status;
    const data = error.response?.data;
    const config = error.config || {};

    // Rate limited: a read is retried once after the server's Retry-After
    // (capped), so a burst of page loads doesn't surface as an error. Writes
    // are never replayed.
    if (status === 429 && !config._retried429 && (config.method || "get").toLowerCase() === "get") {
      config._retried429 = true;
      const after = Number(error.response?.headers?.["retry-after"]);
      const wait = Math.min(Number.isFinite(after) && after > 0 ? after * 1000 : 2500, 8000) + Math.random() * 400;
      await new Promise((r) => setTimeout(r, wait));
      return api(config);
    }

    if (status === 401 && !config._retried && !NO_REFRESH.some((p) => config.url?.startsWith(p))) {
      config._retried = true;
      if (await refreshSession()) return api(config);
      if (unauthorizedHandler && !config.skipAuthRedirect) unauthorizedHandler();
    }

    let message = pickMessage(data);
    // No response at all: offline, a timeout, or the server answered with an
    // error page that has no CORS headers (e.g. a 503 while it restarts).
    if (!error.response) message = "Can't reach the RouteX server right now. Check your connection, or try again in a minute.";
    else if (status === 429) message = "Too many requests right now. Please wait a moment and try again.";
    else if (status >= 500) message = "The server ran into a problem. Please try again shortly.";

    return Promise.reject(new ApiError(message || "Something went wrong. Please try again.", { status, data, cause: error }));
  }
);

export default api;
