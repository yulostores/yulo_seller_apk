import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Text from "../../components/ui/Text";
import { FieldError, Label } from "../../components/Field";
import { FormError } from "../../components/Feedback";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage, fieldError } from "../../lib/errors";
import { isValidPhone, sanitizePhoneInput, toPhoneDigits } from "../../lib/phone";

const RESEND_SECONDS = 30;

/** Phone → one-time code. Calls `onVerified(result)` with what the server said. */
export function PhoneOtpForm({ onVerified, submitLabel = "Continue" }) {
  const { sendOtp, verifyOtp } = useSellerAuth();
  const [step, setStep] = useState("phone");
  const [phoneText, setPhoneText] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devOtp, setDevOtp] = useState(null);
  const [error, setError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [busy, setBusy] = useState(false);
  // The resend countdown runs off a fixed end time, not a chain of 1-second timeouts: on a phone
  // timers can fire early or late (seen in Expo Go: 30 s gone in about one), the clock can't.
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  useEffect(() => {
    if (resendAt <= Date.now()) return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [resendAt]);

  async function requestCode(number) {
    setError("");
    setBusy(true);
    try {
      const res = await sendOtp(number);
      setPhone(number);
      setDevOtp(res?.devOtp ?? null);
      setStep("code");
      setNow(Date.now());
      setResendAt(Date.now() + RESEND_SECONDS * 1000);
    } catch (err) {
      setPhoneError(fieldError(err, "phone") ?? "");
      if (!fieldError(err, "phone")) setError(errorMessage(err, "Could not send the code. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  function submitPhone() {
    const digits = toPhoneDigits(phoneText);
    if (!isValidPhone(digits)) {
      setPhoneError("Enter a valid 10-digit mobile number");
      return;
    }
    setPhoneError("");
    requestCode(digits);
  }

  async function submitCode() {
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit code");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const result = await verifyOtp(phone, code);
      await onVerified({ ...result, phone });
    } catch (err) {
      setError(errorMessage(err, "Could not check the code. Please try again."));
      setBusy(false);
    }
  }

  if (step === "phone") {
    return (
      <View className="gap-5">
        <View>
          <Label>Mobile number</Label>
          <Input
            className="mt-2"
            accessibilityLabel="Mobile number"
            keyboardType="phone-pad"
            autoComplete="tel"
            textContentType="telephoneNumber"
            placeholder="98765 43210"
            value={phoneText}
            invalid={Boolean(phoneError)}
            onChangeText={(t) => {
              setPhoneText(sanitizePhoneInput(t));
              setPhoneError("");
            }}
            onSubmitEditing={submitPhone}
            returnKeyType="send"
          />
          <FieldError message={phoneError} />
        </View>
        <FormError message={error} />
        <Button onPress={submitPhone} busy={busy}>
          {busy ? "Sending code…" : "Send code"}
        </Button>
      </View>
    );
  }

  return (
    <View className="gap-5">
      <View>
        <Text className="text-sm text-muted-foreground">
          We sent a 6-digit code to <Text className="font-semibold text-foreground">+91 {phone}</Text>.
        </Text>
        <Pressable
          accessibilityRole="button"
          className="mt-1 self-start"
          onPress={() => {
            setStep("phone");
            setCode("");
            setError("");
          }}
        >
          <Text className="font-medium text-primary">Change number</Text>
        </Pressable>
      </View>
      <View>
        <Label>Code</Label>
        <Input
          className="mt-2 text-center text-lg"
          style={{ letterSpacing: 8 }}
          accessibilityLabel="Code"
          keyboardType="number-pad"
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          maxLength={6}
          placeholder="••••••"
          value={code}
          onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
          onSubmitEditing={submitCode}
          autoFocus
        />
        {devOtp ? <Text className="mt-1.5 text-xs text-muted-foreground">Development code: {devOtp}</Text> : null}
      </View>
      <FormError message={error} />
      <Button onPress={submitCode} busy={busy}>
        {busy ? "Checking…" : submitLabel}
      </Button>
      <View className="items-center">
        {wait > 0 ? (
          <Text className="text-sm text-muted-foreground">Resend code in {wait}s</Text>
        ) : (
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => requestCode(phone)}>
            <Text className="text-sm font-medium text-primary">Resend code</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
