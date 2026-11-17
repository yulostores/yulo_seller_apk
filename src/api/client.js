import axios from "axios";
import { API_BASE } from "./config";

// The seller app's one HTTP client — the website's (yulo_seller/src/api/client.js), on a phone.
//
// Session model (yulo_backend/API.md § Coupons — Seller authentication):
//   - a short-lived access token (15 min), kept in MEMORY only;
//   - a 7-day refresh token in the httpOnly cookie `yulo_rt_seller`. Android's networking layer
//     keeps cookies (and keeps them across app restarts) exactly as a browser does, so
//     POST /api/seller/auth/refresh works unchanged — `withCredentials` is what lets requests
//     carry the cookie jar on React Native.
//
// A 401 that a fresh token could fix triggers one refresh and one replay. A refused refresh ends
// the session (listeners are told); anything else (429, 5xx, offline) does not.
//
// No default Content-Type: axios sets JSON for plain objects, and a fixed JSON header would turn
// a multipart FormData upload into the literal string "[object FormData]".

let accessToken = null;

export function setAccessToken(token) {
  accessToken = token || null;
}
export function getAccessToken() {
  return accessToken;
}

const client = axios.create({
  baseURL: `${API_BASE}/api`,
  withCredentials: true,
  timeout: 30_000,
});

// The refresh call has its own instance, so the response interceptor can never recurse into it.
export const refreshClient = axios.create({
  baseURL: `${API_BASE}/api`,
  withCredentials: true,
  timeout: 20_000,
});

client.interceptors.request.use((config) => {
  if (accessToken && !config.headers.Authorization)
    config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

// ── Session ended ─────────────────────────────────────────────────────────────
const sessionEndedHandlers = new Set();
export function onSessionEnded(handler) {
  sessionEndedHandlers.add(handler);
  return () => sessionEndedHandlers.delete(handler);
}

// ── Refresh (single-flight) ───────────────────────────────────────────────────
let refreshing = null;

export function refreshSession() {
  if (!refreshing) {
    refreshing = attemptRefresh().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

async function attemptRefresh(attempt = 0) {
  try {
    const { data } = await refreshClient.post("/seller/auth/refresh");
    setAccessToken(data.data.accessToken);
    return data.data.accessToken;
  } catch (raw) {
    const err = normalise(raw);
    const transient = err.status === undefined || err.status >= 500;
    if (transient && attempt < 2) {
      await new Promise((r) => setTimeout(r, 300 * 2 ** attempt));
      return attemptRefresh(attempt + 1);
    }
    if (err.status === 401) {
      setAccessToken(null);
      for (const handler of sessionEndedHandlers) handler(err);
    }
    throw err;
  }
}

/** A token good for a few more minutes — for downloads made outside axios (expo-file-system). */
export async function ensureAccessToken() {
  return accessToken ?? refreshSession();
}

// ── 401 → refresh → replay ────────────────────────────────────────────────────
const RECOVERABLE_401 = new Set(["TOKEN_EXPIRED", "INVALID_TOKEN", "UNAUTHORIZED"]);
// Sign-in endpoints answer 401 for a wrong code / password — the user's input, not the session.
const NO_REFRESH = /^\/seller\/auth\/(otp|signup|select-account|login|refresh)/;

client.interceptors.response.use(
  (res) => res,
  async (raw) => {
    const original = raw.config ?? {};
    const status = raw.response?.status;
    const code = raw.response?.data?.code;
    if (
      status === 401 &&
      RECOVERABLE_401.has(code) &&
      !original._retried &&
      !NO_REFRESH.test(original.url ?? "")
    ) {
      original._retried = true;
      const token = await refreshSession();
      original.headers = { ...original.headers, Authorization: `Bearer ${token}` };
      return client(original);
    }
    return Promise.reject(normalise(raw));
  },
);

/** A plain Error carrying the API's code / status / details — what every screen catches. */
export function normalise(raw) {
  if (raw?.isApiError) return raw;
  const body = raw?.response?.data;
  const err = new Error(body?.message ?? raw?.message ?? "Request failed");
  err.isApiError = true;
  err.code = body?.code;
  err.status = raw?.response?.status;
  err.details = body?.details;
  return err;
}

export default client;
