import { useState } from "react";
import { Pressable, View } from "react-native";
import { AlertTriangle } from "lucide-react-native";

import Button from "../../components/ui/Button";
import Text from "../../components/ui/Text";
import { Facts, FormError } from "../../components/Feedback";
import { onboardingApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/dates";
import { DOCUMENT_TYPES, MISSING_LABELS } from "../../lib/validate";

/** Everything at a glance, what's still missing, and Submit. */
export function ReviewStep({ form, onEdit, onSubmitted }) {
  const [missing, setMissing] = useState(form.missing ?? []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const b = form.business ?? {};
  const o = form.owner ?? {};

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await onSubmitted(await onboardingApi.submit());
    } catch (err) {
      if (err?.code === "ONBOARDING_INCOMPLETE") setMissing(err.details?.missing ?? []);
      else setError(errorMessage(err, "Could not send your application. Please try again."));
      setBusy(false);
    }
  }

  const section = (title, stepIndex, rows) => (
    <View className="rounded-xl border border-border bg-white p-4">
      <View className="mb-1 flex-row items-center justify-between">
        <Text className="font-semibold">{title}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${title}`} hitSlop={8} onPress={() => onEdit(stepIndex)}>
          <Text className="font-medium text-primary">Edit</Text>
        </Pressable>
      </View>
      <Facts rows={rows} />
    </View>
  );

  const address = [b.address?.line1, b.address?.line2, b.address?.city, b.address?.state, b.address?.pincode].filter(Boolean).join(", ");

  return (
    <View className="gap-4">
      {missing.length ? (
        <View accessibilityRole="alert" className="rounded-xl border border-brand-orange/30 bg-[#FFF3E0] p-4">
          <View className="flex-row items-center gap-2">
            <AlertTriangle size={16} color="#D9480F" />
            <Text className="font-semibold text-brand-orange">Still missing before you can submit</Text>
          </View>
          {missing.map((m) => (
            <Text key={m} className="mt-1.5 pl-6">
              • {MISSING_LABELS(m)}
            </Text>
          ))}
        </View>
      ) : null}
      {section("Business", 0, [
        ["Name", b.businessName],
        ["Category", b.category?.name],
        ["GSTIN", b.gstNumber],
        ["Phone", b.businessPhone],
        ["Address", address],
        ["Started on", b.establishedOn ? formatDate(b.establishedOn) : ""],
      ])}
      {section("Owner", 1, [
        ["Name", o.name],
        ["Date of birth", o.dateOfBirth ? formatDate(o.dateOfBirth) : ""],
        ["Mobile", o.phone],
        ["PAN", o.panMasked],
        ["Aadhaar", o.aadhaarMasked],
      ])}
      {section(
        "Team",
        2,
        (form.employees ?? []).length ? form.employees.map((e) => [e.name, `${e.role} · ${e.phone}`]) : [["Team members", "None yet"]],
      )}
      {section(
        "Documents",
        3,
        (form.documents ?? []).length ? form.documents.map((d) => [DOCUMENT_TYPES[d.type] ?? d.type, d.name]) : [["Documents", "None uploaded"]],
      )}
      <FormError message={error} />
      <Button onPress={submit} busy={busy}>
        {busy
          ? "Sending…"
          : form.status === "rejected"
            ? "Resubmit for review"
            : form.submittedAt
              ? "Update my application"
              : "Submit for review"}
      </Button>
    </View>
  );
}
