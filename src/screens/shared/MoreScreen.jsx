import { Pressable, View } from "react-native";
import { ChevronRight, CreditCard, FileSignature, LogOut, MessageSquareText, Receipt, Store } from "lucide-react-native";

import Screen from "../../components/Screen";
import { Card } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { useConfirmSignOut } from "../../components/confirm";
import { moreItemsFor } from "../../lib/access";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { API_BASE, PRODUCTION_API } from "../../api/config";

const ICONS = { Plans: CreditCard, Invoices: Receipt, Reminders: MessageSquareText, Agreement: FileSignature, Profile: Store };

/** The rest of the website's sidebar: Plans, Invoices, Reminder SMS, Agreement, Profile — and sign out. */
export default function MoreScreen({ navigation }) {
  const askSignOut = useConfirmSignOut();
  const { session } = useSellerAuth();
  const items = moreItemsFor(session);
  return (
    <Screen title="More">
      <Card className="overflow-hidden">
        {items.map((item, i) => {
          const Icon = ICONS[item.screen];
          return (
            <Pressable
              key={item.screen}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={() => navigation.navigate(item.screen)}
              className={`flex-row items-center gap-3 px-4 py-4 ${i ? "border-t border-border" : ""}`}
              style={({ pressed }) => (pressed ? { backgroundColor: "#f6efe9" } : null)}
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-secondary">
                <Icon size={18} color="#A4161A" />
              </View>
              <View className="flex-1">
                <Text className="text-[15px] font-semibold">{item.label}</Text>
                <Text className="text-xs text-muted-foreground">{item.hint}</Text>
              </View>
              <ChevronRight size={18} color="#a3a3a3" />
            </Pressable>
          );
        })}
      </Card>
      <Card className="overflow-hidden">
        <Pressable accessibilityRole="button" onPress={askSignOut} className="flex-row items-center gap-3 px-4 py-4">
          <View className="h-9 w-9 items-center justify-center rounded-lg bg-[#FCE9E4]">
            <LogOut size={18} color="#B11226" />
          </View>
          <Text className="flex-1 text-[15px] font-semibold text-brand-maroon">Sign out</Text>
        </Pressable>
      </Card>
      {API_BASE !== PRODUCTION_API ? <Text className="text-center text-xs text-muted-foreground">Server: {API_BASE}</Text> : null}
    </Screen>
  );
}
