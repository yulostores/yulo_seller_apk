import { useState } from "react";
import { View } from "react-native";
import { ShieldCheck } from "lucide-react-native";

import Button from "../../components/ui/Button";
import Text from "../../components/ui/Text";
import { DateField, TextField } from "../../components/Field";
import { FormError } from "../../components/Feedback";
import { onboardingApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { toDateInput } from "../../lib/dates";
import { ownerBody, validateOwner } from "../../lib/validate";
import { serverFieldErrors } from "../../lib/serverErrors";

/**
 * The owner's details. PAN and Aadhaar are typed once: after saving only their masked form comes
 * back, the inputs stay empty, and leaving them empty keeps what is on file.
 */
export function OwnerStep({ form, onSaved }) {
  const saved = { panMasked: form.owner?.panMasked ?? null, aadhaarMasked: form.owner?.aadhaarMasked ?? null };
  const [f, setF] = useState(() => ({
    name: form.owner?.name ?? "",
    dateOfBirth: toDateInput(form.owner?.dateOfBirth),
    phone: form.owner?.phone ?? "",
    pan: "",
    aadhaar: "",
  }));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value }));
    setErrors((x) => ({ ...x, [k]: "" }));
  };

  async function submit() {
    const found = validateOwner(f, saved);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError("");
    try {
      const view = await onboardingApi.saveOwner(ownerBody(f));
      setF((x) => ({ ...x, pan: "", aadhaar: "" }));
      onSaved(view);
    } catch (err) {
      const fields = serverFieldErrors(err);
      if (fields) setErrors(fields);
      else setError(errorMessage(err, "Could not save the owner details."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-5">
      <TextField label="Owner name" autoComplete="name" value={f.name} onChangeText={set("name")} error={errors.name} />
      <DateField
        label="Date of birth"
        value={f.dateOfBirth}
        onChange={set("dateOfBirth")}
        error={errors.dateOfBirth}
        hint="The owner must be 18 or older"
        maximumDate={new Date()}
      />
      <TextField label="Owner mobile" keyboardType="phone-pad" value={f.phone} onChangeText={set("phone")} error={errors.phone} />
      <View className="gap-4 rounded-xl border border-border p-4">
        <View className="flex-row items-center gap-1.5">
          <ShieldCheck size={16} color="#2E7D32" />
          <Text className="text-sm font-semibold">Identity</Text>
        </View>
        <Text className="-mt-2 text-xs text-muted-foreground">
          Stored securely: PAN encrypted, Aadhaar as its last 4 digits only. Once saved they are only ever shown masked.
        </Text>
        <TextField
          label="PAN"
          autoCapitalize="characters"
          autoCorrect={false}
          value={f.pan}
          onChangeText={set("pan")}
          error={errors.pan}
          placeholder={saved.panMasked ?? "ABCDE1234F"}
          hint={saved.panMasked ? `On file: ${saved.panMasked} — leave blank to keep it` : undefined}
        />
        <TextField
          label="Aadhaar number"
          keyboardType="number-pad"
          autoCorrect={false}
          value={f.aadhaar}
          onChangeText={set("aadhaar")}
          error={errors.aadhaar}
          placeholder={saved.aadhaarMasked ?? "1234 5678 9012"}
          hint={saved.aadhaarMasked ? `On file: ${saved.aadhaarMasked} — leave blank to keep it` : undefined}
        />
      </View>
      <FormError message={error} />
      <Button onPress={submit} busy={busy}>
        {busy ? "Saving…" : "Save and continue"}
      </Button>
    </View>
  );
}
