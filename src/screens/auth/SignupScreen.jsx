import { useState } from "react";
import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";

import AuthLayout from "./AuthLayout";
import { PhoneOtpForm } from "./PhoneOtpForm";
import Button from "../../components/ui/Button";
import Text from "../../components/ui/Text";
import { SelectField, TextField } from "../../components/Field";
import { FormError } from "../../components/Feedback";
import { authApi } from "../../api/auth.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage, fieldError } from "../../lib/errors";

// Limits in step with signupSchema (yulo_backend/server/routes/seller/auth.routes.js).
const BUSINESS_MAX = 120;
const NAME_MAX = 100;

export function validateSignup({ businessName, categoryId, ownerName }) {
  const errors = {};
  const b = businessName.trim();
  if (b.length < 2) errors.businessName = "Enter the business name";
  else if (b.length > BUSINESS_MAX) errors.businessName = `At most ${BUSINESS_MAX} characters`;
  if (!categoryId) errors.categoryId = "Choose what kind of business it is";
  const o = ownerName.trim();
  if (o.length < 2) errors.ownerName = "Enter your name";
  else if (o.length > NAME_MAX) errors.ownerName = `At most ${NAME_MAX} characters`;
  return errors;
}

/** Register a business: phone → code → business name, category, owner name. */
export default function SignupScreen({ navigation, route }) {
  const [proof, setProof] = useState(() =>
    route.params?.signupToken ? { signupToken: route.params.signupToken, phone: route.params.phone } : null,
  );
  const [notice, setNotice] = useState("");

  async function onVerified(result) {
    if (result.kind === "signup") return setProof({ signupToken: result.signupToken, phone: result.phone });
    if (result.kind === "session") return; // already registered — signed in
    setNotice("This number already has a login. Sign in to choose your business.");
  }

  return (
    <AuthLayout
      title={proof ? "Your business" : "Register your business"}
      subtitle={proof ? `Mobile verified: +91 ${proof.phone}` : "Start with the mobile number you'll sign in with."}
      footer={
        <Text className="text-sm text-muted-foreground">
          Already registered?{" "}
          <Text accessibilityRole="link" className="font-semibold text-primary" onPress={() => navigation.navigate("Login")}>
            Sign in
          </Text>
        </Text>
      }
    >
      {notice ? (
        <View className="mb-4">
          <FormError message={notice} />
        </View>
      ) : null}
      {proof ? <DetailsForm proof={proof} /> : <PhoneOtpForm onVerified={onVerified} />}
    </AuthLayout>
  );
}

function DetailsForm({ proof }) {
  const { signup } = useSellerAuth();
  const categories = useQuery({ queryKey: ["signup-categories"], queryFn: authApi.categories, staleTime: 10 * 60_000 });
  const [form, setForm] = useState({ businessName: "", categoryId: "", ownerName: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (field) => (value) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((x) => ({ ...x, [field]: "" }));
  };

  async function submit() {
    const found = validateSignup(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setError("");
    setBusy(true);
    try {
      await signup({
        signupToken: proof.signupToken,
        businessName: form.businessName.trim(),
        categoryId: form.categoryId,
        ownerName: form.ownerName.trim(),
      });
    } catch (err) {
      const server = {
        businessName: fieldError(err, "businessName"),
        categoryId: fieldError(err, "categoryId"),
        ownerName: fieldError(err, "ownerName"),
      };
      if (Object.values(server).some(Boolean)) setErrors(server);
      else
        setError(
          err?.status === 401
            ? "Your verification has expired. Please start again."
            : errorMessage(err, "Could not create your business. Please try again."),
        );
      setBusy(false);
    }
  }

  return (
    <View className="gap-5">
      <TextField label="Business name" value={form.businessName} onChangeText={set("businessName")} maxLength={BUSINESS_MAX} error={errors.businessName} />
      <View>
        <SelectField
          label="Category"
          value={form.categoryId}
          onChange={set("categoryId")}
          disabled={categories.isLoading}
          error={errors.categoryId}
          placeholder={categories.isLoading ? "Loading…" : "Choose a category"}
          options={(categories.data ?? []).map((c) => ({ value: c._id, label: c.name }))}
        />
        {categories.isError ? (
          <Text className="mt-1.5 text-xs text-red-600">
            Could not load categories.{" "}
            <Text className="text-xs text-red-600 underline" onPress={() => categories.refetch()}>
              Try again
            </Text>
          </Text>
        ) : null}
      </View>
      <TextField label="Your name" autoComplete="name" value={form.ownerName} onChangeText={set("ownerName")} maxLength={NAME_MAX} error={errors.ownerName} />
      <FormError message={error} />
      <Button onPress={submit} busy={busy}>
        {busy ? "Creating…" : "Create my business"}
      </Button>
      <Text className="text-xs text-muted-foreground">Next you&apos;ll add your shop details and ID documents for Yulo to review.</Text>
    </View>
  );
}
