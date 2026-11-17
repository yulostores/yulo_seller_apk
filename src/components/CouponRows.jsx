import { View } from "react-native";

import Badge from "./ui/Badge";
import Text from "./ui/Text";
import { cn } from "../lib/utils";
import { formatDate } from "../lib/dates";

// The seller's coupon rows (toSellerCouponView on the server): masked name, gender, age band —
// never a phone number or customer id. The website's table becomes a list of rows on a phone.
export const COUPON_STATUS = {
  issued: ["Active", "ok"],
  redeemed: ["Redeemed", "info"],
  expired: ["Expired", "muted"],
  void: ["Void", "danger"],
};
export const GENDER_LABELS = { male: "Male", female: "Female", other: "Other" };
export const AGE_BAND_LABELS = {
  "under-18": "Under 18",
  "18-24": "18–24",
  "25-34": "25–34",
  "35-44": "35–44",
  "45-54": "45–54",
  "55+": "55+",
  "not-given": "Not given",
};

export function StatusBadge({ status }) {
  const [text, variant] = COUPON_STATUS[status] ?? [status, "muted"];
  return <Badge variant={variant}>{text}</Badge>;
}

/** columns: which of 'customer', 'ageBand', 'gender', 'offer', 'issuedAt', 'expiresAt', 'status', 'redeemed'. */
export function CouponList({ rows, columns, label }) {
  const has = (c) => columns.includes(c);
  return (
    <View accessibilityLabel={label} className="overflow-hidden rounded-xl border border-border bg-white">
      {rows.map((r, i) => {
        const facts = [
          has("ageBand") ? ["Age", AGE_BAND_LABELS[r.ageBand] ?? r.ageBand ?? "—"] : null,
          has("gender") ? ["Gender", GENDER_LABELS[r.gender] ?? "—"] : null,
          has("issuedAt") ? ["Issued", formatDate(r.issuedAt)] : null,
          has("expiresAt") ? ["Expires", formatDate(r.expiresAt)] : null,
          has("redeemed") && r.redeemedAt
            ? ["Redeemed", `${formatDate(r.redeemedAt)}${r.redeemedByName ? ` · ${r.redeemedByName}` : ""}`]
            : null,
        ].filter(Boolean);
        return (
          <View key={r.id ?? `${r.code}-${i}`} className={cn("gap-1.5 px-4 py-3", i > 0 && "border-t border-border")}>
            <View className="flex-row items-center gap-2">
              <Text className={cn("flex-1 font-semibold", has("customer") && !r.customerName && "font-medium text-muted-foreground")} numberOfLines={1}>
                {has("customer") ? r.customerName ?? "Name not given" : r.offerTitle ?? "—"}
              </Text>
              {has("status") ? <StatusBadge status={r.status} /> : null}
            </View>
            {has("offer") && has("customer") ? (
              <Text className="text-muted-foreground" numberOfLines={1}>{r.offerTitle ?? "—"}</Text>
            ) : null}
            <View className="flex-row flex-wrap gap-x-4 gap-y-0.5">
              {facts.map(([k, v]) => (
                <Text key={k} className="text-xs text-muted-foreground">
                  {k}: <Text className="text-xs text-foreground">{v}</Text>
                </Text>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}
