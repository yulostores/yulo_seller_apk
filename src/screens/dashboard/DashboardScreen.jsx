import { Pressable, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { Ticket } from "lucide-react-native";

import Screen, { ProgressBar } from "../../components/Screen";
import Badge from "../../components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Empty, formatCount, formatRate, LoadState, StatTile } from "../../components/Feedback";
import { CouponList } from "../../components/CouponRows";
import { TrendChart } from "../../components/charts/TrendChart";
import { reportsApi } from "../../api/seller.api";
import { planHeading } from "../../lib/plans";

/** Dashboard: the plan, the headline numbers, the last 30 days' trend, the latest coupons. */
export default function DashboardScreen({ navigation }) {
  const dashboard = useQuery({ queryKey: ["dashboard"], queryFn: reportsApi.dashboard });
  const trend = useQuery({ queryKey: ["trends", { interval: "day" }], queryFn: () => reportsApi.trends({ interval: "day" }) });

  return (
    <Screen title="Dashboard" onRefresh={() => Promise.all([dashboard.refetch(), trend.refetch()])}>
      <LoadState query={dashboard} errorText="Could not load your dashboard.">
        {(d) => (
          <View className="gap-3">
            <PlanTile plan={d.currentPlan} activePlans={d.activePlans} stock={d.stock} onPlans={() => navigation.navigate("Plans")} />
            <View className="flex-row gap-3">
              <StatTile className="flex-1" testID="tile-issued" label="Issued" value={formatCount(d.coupons.issued)} note="to customers" />
              <StatTile className="flex-1" testID="tile-pending" label="Pending" value={formatCount(d.stock.pending)} note="still to give out" />
            </View>
            <View className="flex-row gap-3">
              <StatTile className="flex-1" testID="tile-redeemed" label="Redeemed" value={formatCount(d.coupons.redeemed)} />
              <StatTile className="flex-1" testID="tile-expired" label="Expired" value={formatCount(d.coupons.expired)} />
            </View>
            <StatTile testID="tile-rate" label="Redemption rate" value={formatRate(d.coupons.redemptionRate)} note="redeemed ÷ issued" />
          </View>
        )}
      </LoadState>

      <Card>
        <CardHeader>
          <CardTitle>Issued vs redeemed — last 30 days</CardTitle>
        </CardHeader>
        <CardContent>
          <LoadState query={trend} errorText="Could not load the trend.">
            {(t) => <TrendChart series={t.series} interval="day" />}
          </LoadState>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle>Recent coupons</CardTitle>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={() => navigation.navigate("Reports")}>
            <Text className="font-medium text-primary">All coupons</Text>
          </Pressable>
        </CardHeader>
        <CardContent>
          <LoadState query={dashboard}>
            {(d) =>
              d.recentCoupons.length ? (
                <CouponList rows={d.recentCoupons} columns={["customer", "offer", "issuedAt", "expiresAt", "status"]} label="Recent coupons" />
              ) : (
                <Empty>No coupons yet. They appear here as customers receive them.</Empty>
              )
            }
          </LoadState>
        </CardContent>
      </Card>
    </Screen>
  );
}

function PlanTile({ plan, activePlans, stock, onPlans }) {
  if (!plan) {
    return (
      <Card testID="plan-tile">
        <CardContent className="flex-row items-center gap-3 p-4">
          <Ticket size={20} color="#D9480F" />
          <Text className="flex-1">No plan yet — customers can&apos;t receive your coupons until you have one.</Text>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={onPlans}>
            <Text className="font-semibold text-primary">See plans</Text>
          </Pressable>
        </CardContent>
      </Card>
    );
  }
  const used = stock.allocated ? Math.min(100, Math.round((stock.issued / stock.allocated) * 100)) : 0;
  return (
    <Card testID="plan-tile">
      <CardContent className="gap-3 p-4">
        <View className="flex-row items-start gap-3">
          <Ticket size={22} color="#D9480F" />
          <View className="flex-1 gap-1">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="font-semibold">{planHeading(activePlans, plan)}</Text>
              <Badge variant={plan.status === "active" ? "ok" : "muted"}>{plan.status === "active" ? "Active" : "Used up"}</Badge>
            </View>
            <Text className="text-muted-foreground">
              {formatCount(stock.issued)} of {formatCount(stock.allocated)} coupons given out · {formatCount(stock.pending)} left
            </Text>
          </View>
          <Pressable accessibilityRole="link" hitSlop={8} onPress={onPlans}>
            <Text className="font-medium text-primary">Plans</Text>
          </Pressable>
        </View>
        <ProgressBar percent={used} label="Coupons given out" />
      </CardContent>
    </Card>
  );
}
