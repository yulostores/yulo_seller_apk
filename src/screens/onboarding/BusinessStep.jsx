import { useState } from "react";
import { Linking, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import * as Location from "expo-location";
import { LocateFixed } from "lucide-react-native";

import Button from "../../components/ui/Button";
import Text from "../../components/ui/Text";
import { DateField, SelectField, TextField } from "../../components/Field";
import { FormError } from "../../components/Feedback";
import { categoriesApi, onboardingApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { toDateInput } from "../../lib/dates";
import { businessBody, validateBusiness } from "../../lib/validate";
import { serverFieldErrors } from "../../lib/serverErrors";

const fromForm = (b) => ({
  businessName: b?.businessName ?? "",
  categoryId: b?.categoryId ? String(b.categoryId) : "",
  gstNumber: b?.gstNumber ?? "",
  line1: b?.address?.line1 ?? "",
  line2: b?.address?.line2 ?? "",
  city: b?.address?.city ?? "",
  state: b?.address?.state ?? "",
  pincode: b?.address?.pincode ?? "",
  businessPhone: b?.businessPhone ?? "",
  establishedOn: toDateInput(b?.establishedOn),
  lat: b?.location?.lat != null ? String(b.location.lat) : "",
  lng: b?.location?.lng != null ? String(b.location.lng) : "",
});

export function Section({ title, children, hint }) {
  return (
    <View className="gap-4 rounded-xl border border-border p-4">
      <Text className="text-sm font-semibold">{title}</Text>
      {hint ? <Text className="-mt-2 text-xs text-muted-foreground">{hint}</Text> : null}
      {children}
    </View>
  );
}

export function BusinessStep({ form, onSaved }) {
  const categories = useQuery({ queryKey: ["categories"], queryFn: categoriesApi.list, staleTime: 10 * 60_000 });
  const [f, setF] = useState(() => fromForm(form.business));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const set = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value }));
    setErrors((x) => ({ ...x, [k]: "", ...(k === "lat" || k === "lng" ? { location: "" } : {}) }));
  };

  async function locate() {
    setLocating(true);
    setErrors((x) => ({ ...x, location: "" }));
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        // Android won't ask again (the person chose "Don't allow"): only Settings can change it.
        setErrors((x) => ({ ...x, location: perm.canAskAgain ? "Location wasn't allowed — allow it, or type the position" : "settings" }));
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setF((x) => ({ ...x, lat: pos.coords.latitude.toFixed(6), lng: pos.coords.longitude.toFixed(6) }));
    } catch {
      setErrors((x) => ({ ...x, location: "Couldn't get your location — allow it, or type the position" }));
    } finally {
      setLocating(false);
    }
  }

  async function submit() {
    const found = validateBusiness(f);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError("");
    try {
      onSaved(await onboardingApi.saveBusiness(businessBody(f)));
    } catch (err) {
      const fields = serverFieldErrors(err, {
        "address.line1": "line1",
        "address.city": "city",
        "address.state": "state",
        "address.pincode": "pincode",
      });
      if (fields) setErrors(fields);
      else setError(errorMessage(err, "Could not save the business details."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-5">
      <TextField label="Business name" value={f.businessName} onChangeText={set("businessName")} error={errors.businessName} maxLength={120} />
      <SelectField
        label="Category"
        value={f.categoryId}
        onChange={set("categoryId")}
        error={errors.categoryId}
        placeholder={categories.isLoading ? "Loading…" : "Choose a category"}
        options={(categories.data ?? []).map((c) => ({ value: c._id, label: c.name }))}
      />
      <TextField
        label="GSTIN (optional)"
        autoCapitalize="characters"
        value={f.gstNumber}
        onChangeText={set("gstNumber")}
        error={errors.gstNumber}
        hint="15 characters, e.g. 29ABCDE1234F1Z5"
      />
      <TextField label="Shop phone" keyboardType="phone-pad" value={f.businessPhone} onChangeText={set("businessPhone")} error={errors.businessPhone} />
      <DateField label="Started on" value={f.establishedOn} onChange={set("establishedOn")} error={errors.establishedOn} maximumDate={new Date()} />
      <Section title="Shop address">
        <TextField label="Address line 1" value={f.line1} onChangeText={set("line1")} error={errors.line1} />
        <TextField label="Address line 2 (optional)" value={f.line2} onChangeText={set("line2")} />
        <TextField label="City" value={f.city} onChangeText={set("city")} error={errors.city} />
        <TextField label="State" value={f.state} onChangeText={set("state")} error={errors.state} />
        <TextField label="Pincode" keyboardType="number-pad" maxLength={6} value={f.pincode} onChangeText={set("pincode")} error={errors.pincode} />
      </Section>
      <Section
        title="Map position (optional)"
        hint="Customers are matched with partners near the restaurant they order from. Without a position your coupons can't be given out."
      >
        <Button variant="outline" icon={LocateFixed} busy={locating} onPress={locate}>
          {locating ? "Finding you…" : "Use my location"}
        </Button>
        <View className="flex-row gap-3">
          <TextField className="flex-1" label="Latitude" keyboardType="decimal-pad" value={f.lat} onChangeText={set("lat")} />
          <TextField className="flex-1" label="Longitude" keyboardType="decimal-pad" value={f.lng} onChangeText={set("lng")} />
        </View>
        {errors.location === "settings" ? (
          <Text className="text-xs text-red-600">
            Location is turned off for this app.{" "}
            <Text className="text-xs font-semibold text-red-600 underline" onPress={() => Linking.openSettings()}>
              Open settings
            </Text>{" "}
            to allow it, or type the position.
          </Text>
        ) : errors.location ? (
          <Text className="text-xs text-red-600">{errors.location}</Text>
        ) : null}
      </Section>
      <FormError message={error} />
      <Button onPress={submit} busy={busy}>
        {busy ? "Saving…" : "Save and continue"}
      </Button>
    </View>
  );
}
