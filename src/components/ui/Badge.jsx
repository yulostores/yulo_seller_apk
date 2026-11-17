import { View } from "react-native";

import { cn } from "../../lib/utils";
import Text from "./Text";

// The website's status colours (components/ui/badge.jsx).
const TONES = {
  default: ["#A4161A", "#FFFFFF"],
  ok: ["#E8F5EC", "#2E7D32"],
  warn: ["#FFF3E0", "#D9480F"],
  info: ["#E7F0FB", "#1565C0"],
  muted: ["#F3F4F6", "#5F5F5F"],
  danger: ["#FCE9E4", "#B11226"],
};

export default function Badge({ variant = "default", children, className }) {
  const [bg, fg] = TONES[variant] ?? TONES.default;
  return (
    <View className={cn("self-start rounded-full px-2.5 py-1", className)} style={{ backgroundColor: bg }}>
      <Text className="text-[11px] font-bold" style={{ color: fg }}>
        {children}
      </Text>
    </View>
  );
}
