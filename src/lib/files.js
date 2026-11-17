import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as IntentLauncher from "expo-intent-launcher";
import { Platform } from "react-native";

import { API_BASE } from "../api/config";
import { ensureAccessToken, refreshSession } from "../api/client";

// Files the API streams with the session token (ID documents, the coupons CSV). A browser turns
// them into a Blob; on a phone they are downloaded into the app's cache and handed to Android
// (open in a viewer, or share / save to Drive, WhatsApp, Files…).

const safeName = (name) => String(name || "file").replace(/[^\w.\-]+/g, "_").slice(0, 80);

/** Downloads `/api…path` to the cache as `filename`. Resolves to { uri, mimeType }. */
export async function downloadFromApi(path, filename) {
  // A fresh folder per download keeps the file's own name (what the share sheet shows).
  const dir = `${FileSystem.cacheDirectory}downloads/${Date.now()}/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
  const target = `${dir}${safeName(filename)}`;
  const attempt = async (token) =>
    FileSystem.downloadAsync(`${API_BASE}/api${path}`, target, {
      headers: { Authorization: `Bearer ${token}` },
    });
  let res = await attempt(await ensureAccessToken());
  if (res.status === 401) res = await attempt(await refreshSession()); // token expired meanwhile
  if (res.status !== 200) {
    await FileSystem.deleteAsync(target, { idempotent: true }).catch(() => {});
    const err = new Error(
      res.status === 404 ? "That file isn't there any more." : "Could not download the file.",
    );
    err.isApiError = true;
    err.status = res.status;
    throw err;
  }
  const mimeType =
    res.headers?.["Content-Type"] ?? res.headers?.["content-type"] ?? res.mimeType ?? null;
  return { uri: res.uri, mimeType: mimeType ? String(mimeType).split(";")[0] : null };
}

/** Opens a downloaded file in the phone's viewer (PDF reader, gallery); share sheet as fallback. */
export async function openFile({ uri, mimeType }) {
  if (Platform.OS === "android") {
    try {
      const contentUri = await FileSystem.getContentUriAsync(uri);
      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data: contentUri,
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
        type: mimeType ?? undefined,
      });
      return;
    } catch {
      /* no app can view it — offer to share instead */
    }
  }
  await shareFile({ uri, mimeType });
}

/** The share sheet — save to Files / Drive, send on WhatsApp or email. */
export async function shareFile({ uri, mimeType }, dialogTitle) {
  if (!(await Sharing.isAvailableAsync())) throw new Error("Sharing isn't available on this phone.");
  await Sharing.shareAsync(uri, { mimeType: mimeType ?? undefined, dialogTitle });
}
