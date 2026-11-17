import { View } from "react-native";

import { cn } from "../../lib/utils";
import Text from "./Text";

export function Card({ className, ...props }) {
  return (
    <View
      className={cn("rounded-2xl border border-border bg-card", className)}
      style={{ elevation: 1, shadowColor: "#23180E", shadowOpacity: 0.05, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } }}
      {...props}
    />
  );
}
export function CardHeader({ className, ...props }) {
  return <View className={cn("gap-1 p-4 pb-2", className)} {...props} />;
}
export function CardTitle({ className, ...props }) {
  return <Text className={cn("text-base font-semibold text-brand-dark", className)} {...props} />;
}
export function CardContent({ className, ...props }) {
  return <View className={cn("p-4 pt-2", className)} {...props} />;
}
