import { useState } from "react";
import { View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Lock } from "lucide-react-native";

import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { TextField } from "../../components/Field";
import { Facts, FormError, LoadState } from "../../components/Feedback";
import { accountApi } from "../../api/seller.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/dates";
import { isValidPincode } from "../../lib/kyc";
import { isValidPhone, toPhoneDigits } from "../../lib/phone";

const KEY = ["profile"];

export function validateContact(f) {
  const e = {};
  if (!isValidPhone(toPhoneDigits(f.businessPhone))) e.businessPhone = "Enter a valid 10-digit mobile number";
  if (f.line1.trim().length < 3) e.line1 = "Enter the shop address";
  if (f.city.trim().length < 2) e.city = "Enter the city";
  if (f.state.trim().length < 2) e.state = "Enter the state";
  if (!isValidPincode(f.pincode)) e.pincode = "Enter a 6-digit pincode";
  return e;
}

/**
 * The approved business as Yulo has it. Identity numbers are only ever shown masked. Only the
 * contact details (shop phone, address) can be changed here — and only by the owner.
 */
export function BusinessProfile() {
  const { session } = useSellerAuth();
  const isOwner = session?.user?.role === "owner";
  const query = useQuery({ queryKey: KEY, queryFn: accountApi.profile });
  return (
    <LoadState query={query} errorText="Could not load your profile.">
      {(p) => (
        <View className="gap-5">
          <Card>
            <CardHeader>
              <View className="flex-row items-center gap-2">
                <CardTitle>Business details</CardTitle>
                <Lock size={14} color="#8a8a8a" accessibilityLabel="Read only" />
              </View>
              <Text className="text-muted-foreground">To change these, contact Yulo support.</Text>
            </CardHeader>
            <CardContent>
              <Facts
                rows={[
                  ["Business name", p.businessName],
                  ["Category", p.category?.name],
                  ["GSTIN", p.gstNumber],
                  ["Started on", p.establishedOn ? formatDate(p.establishedOn) : null],
                  ["Owner", p.owner?.name],
                  ["Owner PAN", p.owner?.panMasked],
                  ["Owner Aadhaar", p.owner?.aadhaarMasked],
                  ["Approved on", p.approvedAt ? formatDate(p.approvedAt) : null],
                  ["Current plan", p.currentPlan?.plan?.name ?? p.currentPlan?.name],
                ]}
              />
            </CardContent>
          </Card>
          <ContactCard key={p.updatedAt ?? "contact"} profile={p} canEdit={isOwner} />
        </View>
      )}
    </LoadState>
  );
}

function ContactCard({ profile, canEdit }) {
  const queryClient = useQueryClient();
  const [f, setF] = useState({
    businessPhone: profile.businessPhone ?? "",
    line1: profile.address?.line1 ?? "",
    line2: profile.address?.line2 ?? "",
    city: profile.address?.city ?? "",
    state: profile.address?.state ?? "",
    pincode: profile.address?.pincode ?? "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value }));
    setErrors((x) => ({ ...x, [k]: "" }));
    setNotice("");
  };

  async function save() {
    const found = validateContact(f);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError("");
    try {
      const updated = await accountApi.updateProfile({
        businessPhone: toPhoneDigits(f.businessPhone),
        address: { line1: f.line1.trim(), line2: f.line2.trim() || null, city: f.city.trim(), state: f.state.trim(), pincode: f.pincode.trim() },
      });
      queryClient.setQueryData(KEY, updated);
      setNotice("Contact details saved.");
    } catch (err) {
      setError(errorMessage(err, "Could not save the contact details."));
    } finally {
      setBusy(false);
    }
  }

  const field = (k, label, extra = {}) => (
    <TextField label={label} value={f[k]} onChangeText={set(k)} error={errors[k]} editable={canEdit} {...extra} />
  );

  return (
    <Card>
      <CardHeader>
        <CardTitle>Contact details</CardTitle>
        {!canEdit ? <Text className="text-muted-foreground">Only the owner can change these.</Text> : null}
      </CardHeader>
      <CardContent className="gap-4">
        {field("businessPhone", "Shop phone", { keyboardType: "phone-pad" })}
        {field("line1", "Address line 1")}
        {field("line2", "Address line 2 (optional)")}
        {field("city", "City")}
        {field("state", "State")}
        {field("pincode", "Pincode", { keyboardType: "number-pad", maxLength: 6 })}
        <FormError message={error} />
        {notice ? <Text className="text-brand-green">{notice}</Text> : null}
        {canEdit ? (
          <Button onPress={save} busy={busy}>
            {busy ? "Saving…" : "Save contact details"}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}
