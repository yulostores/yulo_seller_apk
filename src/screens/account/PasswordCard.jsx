import { useState } from "react";

import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { TextField } from "../../components/Field";
import { FormError } from "../../components/Feedback";
import { authApi } from "../../api/auth.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";

/** The form's rules — the server's (routes/seller/auth.routes.js passwordSchema). */
export function validatePassword(f, hasPassword) {
  const e = {};
  if (hasPassword && !f.current) e.current = "Enter your current password";
  if (f.next.length < 8) e.next = "Use at least 8 characters";
  else if (f.next !== f.confirm) e.confirm = "The two passwords don't match";
  return e;
}

/** Owners can sign in with their phone and a password as well as with a code. */
export function PasswordCard() {
  const { session, reload } = useSellerAuth();
  const hasPassword = Boolean(session?.hasPassword);
  const empty = { current: "", next: "", confirm: "" };
  const [f, setF] = useState(empty);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value }));
    setErrors((x) => ({ ...x, [k]: "" }));
    setError("");
    setSaved(false);
  };

  async function submit() {
    const found = validatePassword(f, hasPassword);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await authApi.setPassword(f.next, hasPassword ? f.current : undefined);
      setF(empty);
      setSaved(true);
      await reload().catch(() => {});
    } catch (err) {
      if (err?.code === "INVALID_CREDENTIALS") setErrors({ current: "That isn't your current password" });
      else setError(errorMessage(err, "Could not save the password."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign-in password</CardTitle>
        <Text className="text-muted-foreground">
          {hasPassword
            ? "You can sign in with your mobile number and this password, or with a code."
            : "Optional. Set one to sign in with your mobile number and a password instead of a code."}
        </Text>
      </CardHeader>
      <CardContent className="gap-4">
        {hasPassword ? (
          <TextField label="Current password" secureTextEntry autoComplete="current-password" value={f.current} onChangeText={set("current")} error={errors.current} />
        ) : null}
        <TextField
          label={hasPassword ? "New password" : "Password"}
          secureTextEntry
          autoComplete="new-password"
          value={f.next}
          onChangeText={set("next")}
          error={errors.next}
          hint="At least 8 characters"
        />
        <TextField label="Type it again" secureTextEntry autoComplete="new-password" value={f.confirm} onChangeText={set("confirm")} error={errors.confirm} />
        <FormError message={error} />
        {saved ? <Text className="text-brand-green">Password saved.</Text> : null}
        <Button onPress={submit} busy={busy}>
          {busy ? "Saving…" : hasPassword ? "Change password" : "Set password"}
        </Button>
      </CardContent>
    </Card>
  );
}
