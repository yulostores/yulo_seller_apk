// Where the API lives. EXPO_PUBLIC_API_BASE is inlined at build time:
//   EXPO_PUBLIC_API_BASE=http://localhost:3100 npx expo start   → a local backend (adb reverse)
// Unset → the production API. A trailing slash is dropped ("…/" would make every call "…//api").
export const normaliseApiBase = (value) =>
  String(value ?? "")
    .trim()
    .replace(/\/+$/, "");

export const PRODUCTION_API = "https://yulo-backend-f4juo.ondigitalocean.app";

export const API_BASE =
  normaliseApiBase(process.env.EXPO_PUBLIC_API_BASE) || PRODUCTION_API;
