import { useEffect, useRef } from "react";
import { AppState, Linking, Modal, Pressable, View } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";
import { X } from "lucide-react-native";

import Button from "../../components/ui/Button";
import Text from "../../components/ui/Text";

/** Full-screen camera that reads one QR code and hands its text to `onScan`. */
export function QrScanner({ onScan, onClose }) {
  const [permission, requestPermission, getPermission] = useCameraPermissions();
  const done = useRef(false);

  // Back from the phone's Settings (camera switched on there): read the permission again.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") getPermission();
    });
    return () => sub.remove();
  }, [getPermission]);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission, requestPermission]);

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View className="flex-1 bg-black">
        {permission?.granted ? (
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={({ data }) => {
              if (done.current) return; // the camera reports the same code many times a second
              done.current = true;
              onScan(data);
            }}
          />
        ) : (
          <View className="flex-1 items-center justify-center gap-4 px-8">
            <Text className="text-center text-base text-white">
              {permission === null
                ? "Opening the camera…"
                : "Yulo Partner needs the camera to scan coupon QR codes."}
            </Text>
            {permission && !permission.granted ? (
              // Ask first even when the last answer said "don't ask again" — that answer can be
              // stale (the camera switched on in Settings since); Settings only if asking fails.
              <Button
                onPress={async () => {
                  const r = await requestPermission();
                  if (!r.granted && !r.canAskAgain) Linking.openSettings();
                }}
              >
                Allow camera
              </Button>
            ) : null}
          </View>
        )}
        <SafeAreaView edges={["top", "bottom"]} className="absolute inset-0" pointerEvents="box-none">
          <View className="flex-row items-center justify-between px-4 py-3" pointerEvents="box-none">
            <Text className="text-base font-semibold text-white">Scan the coupon QR</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close scanner" onPress={onClose} hitSlop={12} className="rounded-full bg-black/50 p-2">
              <X size={22} color="#fff" />
            </Pressable>
          </View>
          {permission?.granted ? (
            <View className="flex-1 items-center justify-center" pointerEvents="none">
              <View style={{ width: 240, height: 240, borderWidth: 3, borderColor: "#fff", borderRadius: 24 }} />
              <Text className="mt-4 text-sm text-white">Point at the QR code in the customer&apos;s Yulo app</Text>
            </View>
          ) : null}
        </SafeAreaView>
      </View>
    </Modal>
  );
}
