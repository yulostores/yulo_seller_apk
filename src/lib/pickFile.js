import { Alert } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";

import { DOCUMENT_MIME } from "./validate.js";

// Choosing an ID document on a phone: take a photo, or pick a file (photo or PDF). Resolves to
// { uri, name, type, size } — the shape lib/validate.js#fileError and the upload expect — or null.

const extOf = (mime) => ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" })[mime] ?? "bin";

async function takePhoto(baseName) {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) {
    Alert.alert("Camera not allowed", "Allow the camera for Yulo Partner in your phone's settings, or choose a file instead.");
    return null;
  }
  // Re-encoded as JPEG at this quality: a document stays legible and well under the 5 MB limit.
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.6 });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  const type = a.mimeType ?? "image/jpeg";
  return { uri: a.uri, name: a.fileName ?? `${baseName}.${extOf(type)}`, type, size: a.fileSize ?? 0 };
}

async function chooseFile(baseName) {
  const res = await DocumentPicker.getDocumentAsync({ type: DOCUMENT_MIME, copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.length) return null;
  const a = res.assets[0];
  const type = a.mimeType ?? "application/octet-stream";
  return { uri: a.uri, name: a.name ?? `${baseName}.${extOf(type)}`, type, size: a.size ?? 0 };
}

/** Asks how, then picks. `label` names the document in the question. */
export function pickDocument(label, baseName = "document") {
  return new Promise((resolve) => {
    Alert.alert(
      `Upload ${label}`,
      "A clear photo or a PDF, up to 5 MB.",
      [
        { text: "Cancel", style: "cancel", onPress: () => resolve(null) },
        { text: "Choose a file", onPress: () => chooseFile(baseName).then(resolve, () => resolve(null)) },
        { text: "Take a photo", onPress: () => takePhoto(baseName).then(resolve, () => resolve(null)) },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
