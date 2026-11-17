import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LogOut } from "lucide-react-native";

import Badge from "./ui/Badge";
import Text from "./ui/Text";
import { useSellerAuth } from "../context/SellerAuthContext";
import { ROLE_LABELS, roleBadge } from "../lib/access";
import { useConfirmSignOut } from "./confirm";

// The website's top bar: business name, the person's name, their role, sign out.
export default function AppHeader() {
  const insets = useSafeAreaInsets();
  const { session } = useSellerAuth();
  const askSignOut = useConfirmSignOut();
  const role = session?.user?.role;
  return (
    <View style={{ paddingTop: insets.top }} className="border-b border-border bg-white">
      <View className="flex-row items-center gap-3 px-4 py-3">
        <View className="min-w-0 flex-1">
          <Text className="text-[15px] font-semibold text-brand-dark" numberOfLines={1} testID="business-name">
            {session?.seller?.businessName}
          </Text>
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {session?.user?.name}
          </Text>
        </View>
        {role ? <Badge variant={roleBadge(role)}>{ROLE_LABELS[role] ?? role}</Badge> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Sign out" hitSlop={10} onPress={askSignOut} className="rounded-lg p-1.5">
          <LogOut size={20} color="#6b6b6b" />
        </Pressable>
      </View>
    </View>
  );
}
