import { View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

import Screen, { Logo } from "../../components/Screen";
import Text from "../../components/ui/Text";

// The website's sign-in frame on a phone: the brand band on top, then the form.
export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <Screen safeTop contentClassName="gap-0 px-0 pt-0">
      <LinearGradient colors={["#23180E", "#1A120A"]} style={{ paddingHorizontal: 24, paddingTop: 28, paddingBottom: 30 }}>
        <Logo light />
        <Text className="mt-6 text-[11px] font-semibold uppercase tracking-widest text-brand-saffron">
          Coupon partner portal
        </Text>
        <Text className="mt-2 text-[26px] font-bold leading-8 text-white">
          Bring Yulo&apos;s diners <Text className="text-[26px] font-bold text-brand-saffron">to your door.</Text>
        </Text>
        <Text className="mt-3 text-sm leading-5 text-white/60">
          Your coupons reach customers right after they order food on Yulo. Redeem them at the counter and see who came back.
        </Text>
      </LinearGradient>
      <View className="px-6 pt-8">
        <Text className="text-2xl font-bold text-brand-dark">{title}</Text>
        {subtitle ? <Text className="mt-1.5 text-sm text-muted-foreground">{subtitle}</Text> : null}
        <View className="mt-7">{children}</View>
        {footer ? <View className="mt-6 items-center">{footer}</View> : null}
      </View>
    </Screen>
  );
}
