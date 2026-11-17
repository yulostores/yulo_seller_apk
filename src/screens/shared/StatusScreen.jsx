import { View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Clock, FileSignature, FileText, LogOut, ShieldAlert, XCircle } from "lucide-react-native";

import Screen, { Logo } from "../../components/Screen";
import Button from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Notice } from "../../components/Feedback";
import { useConfirmSignOut } from "../../components/confirm";
import { onboardingApi } from "../../api/seller.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { formatDate } from "../../lib/dates";

// Where a business that isn't (or is no longer) approved lands. The session re-checks itself while
// waiting, so approval moves the owner on by itself.
export default function StatusScreen({ navigation }) {
  const { session, reload } = useSellerAuth();
  const askSignOut = useConfirmSignOut();
  const status = useQuery({ queryKey: ["seller-status"], queryFn: onboardingApi.status, refetchInterval: 60_000 });
  const sellerStatus = status.data?.status ?? session?.seller?.status;
  const submittedAt = status.data?.submittedAt ?? null;
  const reason = status.data?.rejectionReason ?? session?.seller?.rejectionReason;
  const isOwner = session?.user?.role === "owner";

  let content;
  if (sellerStatus === "pending" && status.isLoading) {
    content = { icon: Clock, title: "Loading your application…", text: "", action: null };
  } else if (sellerStatus === "pending" && !submittedAt) {
    content = {
      icon: FileText,
      title: "Finish your application",
      text: "Add your business details, the owner's ID and documents, then send them to Yulo for review.",
      action: isOwner ? "Continue application" : null,
    };
  } else if (sellerStatus === "pending") {
    content = {
      icon: Clock,
      title: "Your business is under review",
      text: `Sent on ${formatDate(submittedAt)}. Yulo usually reviews applications within two working days. This screen moves on by itself once you're approved.`,
      action: isOwner ? "View or edit application" : null,
    };
  } else if (sellerStatus === "rejected") {
    content = {
      icon: XCircle,
      title: "Your application needs changes",
      text: reason ? `Yulo's note: ${reason}` : "Yulo couldn't approve the application as it is.",
      action: isOwner ? "Edit and resubmit" : null,
    };
  } else if (sellerStatus === "suspended") {
    content = {
      icon: ShieldAlert,
      title: "This account is suspended",
      text: "Coupons can't be given out or redeemed right now. Please contact Yulo support to resolve this.",
      action: null,
    };
  } else {
    content = { icon: Clock, title: "Checking your account…", text: "", action: null };
  }
  const Icon = content.icon;

  return (
    <Screen safeTop contentClassName="flex-grow justify-center" onRefresh={() => Promise.all([status.refetch(), reload().catch(() => {})])}>
      <View className="items-center">
        <Logo />
      </View>
      <Card>
        <CardContent className="items-center gap-4 p-6">
          <Icon size={40} color="#D9480F" />
          <Text className="text-center text-xl font-bold text-brand-dark">{content.title}</Text>
          {content.text ? <Text className="text-center text-sm text-muted-foreground">{content.text}</Text> : null}
          {status.isError ? (
            <Notice tone="error" className="self-stretch">
              <Text className="text-sm text-brand-maroon">
                Couldn&apos;t check the latest state of your application.{" "}
                <Text className="text-sm text-brand-maroon underline" onPress={() => status.refetch()}>
                  Try again
                </Text>
              </Text>
            </Notice>
          ) : null}
          <Text className="text-xs text-muted-foreground">{session?.seller?.businessName}</Text>
          <View className="gap-2 self-stretch pt-2">
            {content.action ? <Button onPress={() => navigation.navigate("Onboarding")}>{content.action}</Button> : null}
            {isOwner && sellerStatus !== "suspended" ? (
              <Button variant="outline" icon={FileSignature} onPress={() => navigation.navigate("Agreement")}>
                Partner agreement
              </Button>
            ) : null}
            <Button variant="ghost" icon={LogOut} onPress={askSignOut}>
              Sign out
            </Button>
          </View>
        </CardContent>
      </Card>
    </Screen>
  );
}
