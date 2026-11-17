import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { ChevronRight } from "lucide-react-native";

import Badge from "../../components/ui/Badge";
import Text from "../../components/ui/Text";
import { FormError } from "../../components/Feedback";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { ROLE_LABELS } from "../../lib/access";
import { cn } from "../../lib/utils";

const STATUS_LABELS = { pending: "Under review", active: "Active", rejected: "Not approved", suspended: "Suspended" };

/** One number with logins at several businesses: pick one. */
export function AccountChooser({ selectToken, accounts }) {
  const { selectAccount } = useSellerAuth();
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");

  async function choose(account) {
    setBusyId(account.sellerUserId);
    setError("");
    try {
      await selectAccount(selectToken, account.sellerUserId);
    } catch (err) {
      setError(errorMessage(err, "Could not open that business. Please sign in again."));
      setBusyId(null);
    }
  }

  return (
    <View className="gap-3">
      <Text className="text-sm text-muted-foreground">This number works at more than one business. Which one do you want to open?</Text>
      {accounts.map((a) => (
        <Pressable
          key={a.sellerUserId}
          accessibilityRole="button"
          accessibilityLabel={a.businessName}
          disabled={Boolean(busyId)}
          onPress={() => choose(a)}
          className={cn("flex-row items-center gap-3 rounded-xl border border-border bg-white px-4 py-3", busyId && "opacity-60")}
        >
          <View className="flex-1 gap-1.5">
            <Text className="font-semibold">{a.businessName}</Text>
            <View className="flex-row gap-1.5">
              <Badge variant="muted">{ROLE_LABELS[a.role] ?? a.role}</Badge>
              <Badge variant={a.sellerStatus === "active" ? "ok" : "warn"}>{STATUS_LABELS[a.sellerStatus] ?? a.sellerStatus}</Badge>
            </View>
          </View>
          {busyId === a.sellerUserId ? <ActivityIndicator color="#A4161A" /> : <ChevronRight size={18} color="#8a8a8a" />}
        </Pressable>
      ))}
      <FormError message={error} />
    </View>
  );
}
