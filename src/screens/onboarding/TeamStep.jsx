import { useState } from "react";
import { View } from "react-native";
import { Plus, Trash2 } from "lucide-react-native";

import Button from "../../components/ui/Button";
import Text from "../../components/ui/Text";
import { DateField, GENDER_OPTIONS, SelectField, TextField } from "../../components/Field";
import { Empty, FormError } from "../../components/Feedback";
import { onboardingApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { toDateInput } from "../../lib/dates";
import { memberBody, STAFF_ROLES, validateTeam } from "../../lib/validate";

const blank = () => ({ name: "", phone: "", role: "employee", dateOfBirth: "", gender: "", experienceYears: "" });
const fromServer = (u) => ({
  name: u.name ?? "",
  phone: u.phone ?? "",
  role: u.role ?? "employee",
  dateOfBirth: toDateInput(u.dateOfBirth),
  gender: u.gender ?? "",
  experienceYears: u.experienceYears != null ? String(u.experienceYears) : "",
});

/** Managers and employees who will sign in (optional — can be added later from Profile → Team). */
export function TeamStep({ form, onSaved, onSkip }) {
  const [rows, setRows] = useState(() => (form.employees ?? []).map(fromServer));
  const [errors, setErrors] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (i, k) => (value) => {
    setRows((list) => list.map((r, j) => (j === i ? { ...r, [k]: value } : r)));
    setErrors((list) => list.map((x, j) => (j === i ? { ...x, [k]: "" } : x)));
  };

  async function submit() {
    const found = validateTeam(rows, form.owner?.phone);
    setErrors(found);
    if (found.some((x) => Object.keys(x).length)) return;
    setBusy(true);
    setError("");
    try {
      onSaved(await onboardingApi.saveEmployees(rows.map(memberBody)));
    } catch (err) {
      const dupes = err?.details?.duplicatePhones;
      setError(dupes?.length ? `Each person needs their own number (repeated: ${dupes.join(", ")})` : errorMessage(err, "Could not save the team."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-5">
      <Text className="text-sm text-muted-foreground">
        Everyone who will sign in to redeem coupons. Each person signs in with their own mobile number. You can skip this and add people later.
      </Text>
      {rows.length === 0 ? <Empty>No team members yet.</Empty> : null}
      {rows.map((r, i) => (
        <View key={i} className="gap-4 rounded-xl border border-border p-4" accessibilityLabel={`Team member ${i + 1}`}>
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-semibold">Team member {i + 1}</Text>
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              onPress={() => {
                setRows((l) => l.filter((_, j) => j !== i));
                setErrors((l) => l.filter((_, j) => j !== i));
              }}
            >
              Remove
            </Button>
          </View>
          <TextField label="Name" value={r.name} onChangeText={update(i, "name")} error={errors[i]?.name} />
          <TextField label="Mobile" keyboardType="phone-pad" value={r.phone} onChangeText={update(i, "phone")} error={errors[i]?.phone} />
          <SelectField label="Role" value={r.role} onChange={update(i, "role")} error={errors[i]?.role} options={STAFF_ROLES} />
          <DateField label="Date of birth (optional)" optional value={r.dateOfBirth} onChange={update(i, "dateOfBirth")} error={errors[i]?.dateOfBirth} maximumDate={new Date()} />
          <SelectField label="Gender (optional)" value={r.gender} onChange={update(i, "gender")} options={GENDER_OPTIONS} placeholder="—" />
          <TextField
            label="Experience, years (optional)"
            keyboardType="number-pad"
            value={r.experienceYears}
            onChangeText={update(i, "experienceYears")}
            error={errors[i]?.experienceYears}
          />
        </View>
      ))}
      <Button
        variant="outline"
        icon={Plus}
        onPress={() => {
          setRows((l) => [...l, blank()]);
          setErrors((l) => [...l, {}]);
        }}
      >
        Add a person
      </Button>
      <FormError message={error} />
      <View className="gap-2">
        <Button onPress={submit} busy={busy}>
          {busy ? "Saving…" : "Save and continue"}
        </Button>
        {rows.length === 0 && (form.employees ?? []).length === 0 ? (
          <Button variant="ghost" onPress={onSkip}>
            Skip for now
          </Button>
        ) : null}
      </View>
    </View>
  );
}
