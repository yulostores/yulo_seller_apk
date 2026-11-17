import { useState } from "react";
import { Pressable, View } from "react-native";

import AuthLayout from "./AuthLayout";
import { AccountChooser } from "./AccountChooser";
import { PhoneOtpForm } from "./PhoneOtpForm";
import Button from "../../components/ui/Button";
import Text from "../../components/ui/Text";
import { TextField } from "../../components/Field";
import { FormError } from "../../components/Feedback";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { isValidPhone, sanitizePhoneInput, toPhoneDigits } from "../../lib/phone";

/**
 * Sign in with a one-time code (everyone) or a password (owners who set one). A number with no
 * business yet continues into sign-up; a number at several businesses picks one. Once signed in,
 * the navigator moves to that login's home screen by itself.
 */
export default function LoginScreen({ navigation }) {
  const [mode, setMode] = useState("otp");
  const [choice, setChoice] = useState(null);

  async function onVerified(result) {
    if (result.kind === "session") return;
    if (result.kind === "signup") return navigation.navigate("Signup", { signupToken: result.signupToken, phone: result.phone });
    setChoice(result);
  }

  if (choice) {
    return (
      <AuthLayout title="Choose a business" subtitle={`Signed in as +91 ${choice.phone}`}>
        <AccountChooser selectToken={choice.selectToken} accounts={choice.accounts} />
        <Pressable className="mt-5 items-center" onPress={() => setChoice(null)}>
          <Text className="font-medium text-muted-foreground">Use another number</Text>
        </Pressable>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Owners, managers and staff of Yulo coupon partners."
      footer={
        <Text className="text-sm text-muted-foreground">
          New to Yulo?{" "}
          <Text accessibilityRole="link" className="font-semibold text-primary" onPress={() => navigation.navigate("Signup")}>
            Register your business
          </Text>
        </Text>
      }
    >
      {mode === "otp" ? <PhoneOtpForm onVerified={onVerified} submitLabel="Sign in" /> : <PasswordForm />}
      <Pressable accessibilityRole="button" className="mt-5 items-center" onPress={() => setMode((m) => (m === "otp" ? "password" : "otp"))}>
        <Text className="font-medium text-muted-foreground">
          {mode === "otp" ? "Owner? Sign in with a password" : "Sign in with a one-time code"}
        </Text>
      </Pressable>
    </AuthLayout>
  );
}

function PasswordForm() {
  const { passwordLogin } = useSellerAuth();
  const [phoneText, setPhoneText] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    const phone = toPhoneDigits(phoneText);
    if (!isValidPhone(phone)) return setError("Enter a valid 10-digit mobile number");
    if (!password) return setError("Enter your password");
    setError("");
    setBusy(true);
    try {
      await passwordLogin(phone, password);
    } catch (err) {
      setError(errorMessage(err, "Could not sign in. Please try again."));
      setBusy(false);
    }
  }

  return (
    <View className="gap-5">
      <TextField label="Mobile number" keyboardType="phone-pad" autoComplete="tel" value={phoneText} onChangeText={(t) => setPhoneText(sanitizePhoneInput(t))} />
      <TextField label="Password" secureTextEntry autoComplete="current-password" value={password} onChangeText={setPassword} onSubmitEditing={submit} />
      <FormError message={error} />
      <Button onPress={submit} busy={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
    </View>
  );
}
