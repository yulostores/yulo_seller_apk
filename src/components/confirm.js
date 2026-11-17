import { Alert } from "react-native";

import { useSellerAuth } from "../context/SellerAuthContext";

/** Sign out, after a confirm (a stray tap on a phone shouldn't end the session). */
export function useConfirmSignOut() {
  const { logout } = useSellerAuth();
  return () =>
    Alert.alert("Sign out?", "You'll need your mobile number and a code (or password) to sign in again.", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => logout() },
    ]);
}
