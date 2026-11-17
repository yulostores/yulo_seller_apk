import { useState } from "react";
import { Pressable, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Info, Ticket, X, XCircle } from "lucide-react-native";

import Screen, { ProgressBar } from "../../components/Screen";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Empty, Notice, Spinner } from "../../components/Feedback";
import { plansApi } from "../../api/seller.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/dates";
import { formatPaise, formatRupees } from "../../lib/money";
import { openRazorpayCheckout, RazorpayCancelledError, RazorpayUnavailableError } from "../../lib/razorpay";
import { planHeading } from "../../lib/plans";

export const PLANS_KEY = ["plans"];
export const SUBSCRIPTIONS_KEY = ["subscriptions"];

/**
 * Plans: the current plan's coupon stock, the plans on sale (the owner buys through Razorpay), and
 * every purchase. Managers see it read-only.
 */
export default function PlansScreen() {
  const { session } = useSellerAuth();
  const isOwner = session?.user?.role === "owner";
  const queryClient = useQueryClient();
  const plans = useQuery({ queryKey: PLANS_KEY, queryFn: plansApi.list });
  const subs = useQuery({ queryKey: SUBSCRIPTIONS_KEY, queryFn: plansApi.subscriptions });
  const [purchase, setPurchase] = useState({ state: "idle" });

  const refreshSubs = () => {
    queryClient.invalidateQueries({ queryKey: SUBSCRIPTIONS_KEY });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  async function buy(plan) {
    setPurchase({ state: "starting", planKey: plan.key });
    let started;
    try {
      started = await plansApi.buy(plan.key);
    } catch (err) {
      return setPurchase({ state: "failed", message: errorMessage(err, "Could not start the purchase. Please try again.") });
    }
    const subscriptionId = started.subscription._id;
    try {
      let activated;
      if (!started.razorpayOrder && started.paymentSimulated) {
        activated = await plansApi.simulate(subscriptionId); // local development only
      } else {
        setPurchase({ state: "checkout", planKey: plan.key });
        const fields = await openRazorpayCheckout(started.razorpayOrder, {
          description: `${plan.name} plan — ${plan.couponAllocation} coupons`,
          prefill: { contact: session?.user?.phone ? `+91${session.user.phone}` : undefined, name: session?.user?.name },
        });
        setPurchase({ state: "verifying", planKey: plan.key });
        activated = await plansApi.verify(subscriptionId, fields);
      }
      setPurchase({ state: "success", subscription: activated });
      refreshSubs();
    } catch (err) {
      if (err instanceof RazorpayUnavailableError) return setPurchase({ state: "failed", message: err.message });
      if (err instanceof RazorpayCancelledError) return setPurchase({ state: "cancelled", reason: err.failureReason });
      if (err?.code === "PAYMENT_VERIFICATION_FAILED") {
        return setPurchase({
          state: "failed",
          message: "The payment couldn't be accepted for this plan. If money left your account, it will be refunded automatically.",
        });
      }
      if (err?.code === "ALREADY_PAID") {
        refreshSubs();
        return setPurchase({ state: "failed", message: "This plan was already paid — the second payment will be refunded." });
      }
      // No answer, or the server stumbled: the payment may well have gone through (the webhook
      // activates the plan by itself). Never call it failed — check.
      setPurchase({ state: "unconfirmed", subscriptionId, planKey: plan.key });
      refreshSubs();
    }
  }

  async function checkAgain() {
    const fresh = await queryClient.fetchQuery({ queryKey: SUBSCRIPTIONS_KEY, queryFn: plansApi.subscriptions });
    const sub = fresh.subscriptions.find((s) => s._id === purchase.subscriptionId);
    if (sub && sub.status !== "pending_payment") setPurchase({ state: "success", subscription: sub });
  }

  const busy = ["starting", "checkout", "verifying"].includes(purchase.state);

  return (
    <Screen onRefresh={() => Promise.all([plans.refetch(), subs.refetch()])}>
      <PurchaseBanner purchase={purchase} onCheckAgain={checkAgain} onClose={() => setPurchase({ state: "idle" })} />

      {subs.isLoading ? <Spinner /> : subs.isError ? <LoadError error={subs.error} onRetry={subs.refetch} /> : <CurrentPlan data={subs.data} />}

      <View className="gap-3">
        <Text className="text-lg font-semibold">{subs.data?.currentPlan ? "Add more coupons" : "Choose a plan"}</Text>
        {!isOwner ? <Text className="text-muted-foreground">Only the owner of the business can buy a plan.</Text> : null}
        {plans.isLoading ? (
          <Spinner />
        ) : plans.isError ? (
          <LoadError error={plans.error} onRetry={plans.refetch} />
        ) : plans.data.length === 0 ? (
          <Empty>No plans are on sale right now. Please contact Yulo.</Empty>
        ) : (
          plans.data.map((p) => (
            <PlanCard
              key={p.key}
              plan={p}
              canBuy={isOwner}
              busy={busy}
              working={busy && purchase.planKey === p.key}
              state={purchase.state}
              onBuy={() => buy(p)}
            />
          ))
        )}
        <View className="flex-row items-start gap-2 rounded-xl border border-border bg-white p-3">
          <Info size={16} color="#737373" style={{ marginTop: 2 }} />
          <Text className="flex-1 text-muted-foreground">
            Paid Yulo directly — bank transfer, UPI or cheque? <Text className="font-semibold text-foreground">Contact Yulo</Text> with your payment reference and
            they&apos;ll record it; the plan starts straight away.
          </Text>
        </View>
      </View>

      <View className="gap-3">
        <Text className="text-lg font-semibold">Purchase history</Text>
        {subs.data ? <History subscriptions={subs.data.subscriptions} /> : null}
      </View>
    </Screen>
  );
}

function CurrentPlan({ data }) {
  const { stock, currentPlan, activePlans } = data;
  if (!currentPlan) {
    return (
      <Card>
        <CardContent className="p-5">
          <Text className="text-muted-foreground">
            You don&apos;t have a plan yet. Customers start receiving your coupons as soon as you buy one and your offer is approved.
          </Text>
        </CardContent>
      </Card>
    );
  }
  const used = stock.allocated ? Math.min(100, Math.round((stock.issued / stock.allocated) * 100)) : 0;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-2">
        <View className="flex-1 flex-row items-center gap-2">
          <Ticket size={20} color="#D9480F" />
          <CardTitle className="flex-1">{planHeading(activePlans, currentPlan)}</CardTitle>
        </View>
        <Badge variant={currentPlan.status === "active" ? "ok" : "muted"}>{currentPlan.status === "active" ? "Active" : "Used up"}</Badge>
      </CardHeader>
      <CardContent className="gap-4">
        <View className="flex-row gap-2">
          {[
            ["Coupons bought", stock.allocated],
            ["Given to customers", stock.issued],
            ["Left to give", stock.remaining],
          ].map(([label, value]) => (
            <View key={label} className="flex-1 items-center rounded-xl bg-secondary p-3">
              <Text className="text-center text-xs text-muted-foreground">{label}</Text>
              <Text className="text-2xl font-bold" testID={`stock-${label}`}>
                {value.toLocaleString("en-IN")}
              </Text>
            </View>
          ))}
        </View>
        <View>
          <ProgressBar percent={used} label="Coupons given out" />
          <Text className="mt-1.5 text-xs text-muted-foreground">{used}% given out</Text>
        </View>
        {stock.remaining === 0 ? (
          <Text className="font-medium text-brand-maroon">You have no coupons left to give. Buy a plan to keep reaching customers.</Text>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Row({ label, value, strong, testID }) {
  return (
    <View className={`flex-row justify-between ${strong ? "border-t border-border pt-2" : ""}`}>
      <Text className={strong ? "text-base font-bold" : "text-muted-foreground"}>{label}</Text>
      <Text className={strong ? "text-base font-bold" : ""} testID={testID}>
        {value}
      </Text>
    </View>
  );
}

function PlanCard({ plan, canBuy, busy, working, state, onBuy }) {
  const label = working ? (state === "checkout" ? "Complete the payment…" : state === "verifying" ? "Confirming…" : "Starting…") : `Buy ${plan.name}`;
  // Online purchases add the payment handling fee; an older API without it shows the plain price.
  const online = plan.online ?? null;
  const totalPaise = online ? online.totalPaise : plan.totalPaise;
  return (
    <Card testID={`plan-${plan.key}`}>
      <CardHeader>
        <CardTitle>{plan.name}</CardTitle>
        <Text className="text-muted-foreground">{plan.couponAllocation.toLocaleString("en-IN")} coupons</Text>
      </CardHeader>
      <CardContent className="gap-3">
        <View className="gap-1.5">
          <Row label="Price" value={formatRupees(plan.price.base)} />
          {online ? <Row label={`Payment handling fee (${online.handlingFeePercent}%)`} value={formatRupees(online.price.handlingFee)} /> : null}
          <Row label={`GST (${plan.gstPercent}%)`} value={formatRupees(online ? online.price.gst : plan.price.gst)} />
          <Row strong label="Total" value={formatRupees(online ? online.price.total : plan.price.total)} testID={`total-${plan.key}`} />
        </View>
        <Text className="text-xs text-muted-foreground">{formatPaise(Math.round(totalPaise / plan.couponAllocation))} per coupon, all included</Text>
        {online ? (
          <Text className="text-xs text-muted-foreground" testID={`offline-${plan.key}`}>
            Paying Yulo directly (bank transfer, UPI, cheque)? {formatRupees(plan.price.total)} incl. GST — no handling fee.
          </Text>
        ) : null}
        {canBuy ? (
          <Button disabled={busy} busy={working} onPress={onBuy}>
            {label}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

function PurchaseBanner({ purchase, onCheckAgain, onClose }) {
  const { state } = purchase;
  const close = (
    <Pressable accessibilityLabel="Dismiss" hitSlop={10} onPress={onClose} className="absolute right-3 top-3">
      <X size={16} color="#777" />
    </Pressable>
  );
  let content = null;
  if (state === "success") {
    const s = purchase.subscription;
    content = (
      <Notice tone="ok" icon={CheckCircle2} title={`${s.plan.name} plan activated.`}>
        {`${s.allocated.toLocaleString("en-IN")} coupons are ready to reach customers.`}
      </Notice>
    );
  } else if (state === "cancelled") {
    content = (
      <Notice tone="warn" icon={XCircle}>
        {purchase.reason ? `Payment failed: ${purchase.reason}. Nothing was charged — you can try again.` : "Payment cancelled. Nothing was charged."}
      </Notice>
    );
  } else if (state === "failed") {
    content = (
      <Notice tone="error" icon={XCircle}>
        {purchase.message}
      </Notice>
    );
  } else if (state === "unconfirmed") {
    content = (
      <Notice
        tone="warn"
        icon={Info}
        action={
          <Text className="font-semibold text-[#8a3a0a] underline" onPress={onCheckAgain}>
            Check again
          </Text>
        }
      >
        We couldn&apos;t confirm your payment yet. If it went through, your plan activates by itself within a few minutes.
      </Notice>
    );
  }
  if (!content) return null;
  return (
    <View>
      {content}
      {close}
    </View>
  );
}

const STATUS = { active: ["Active", "ok"], exhausted: ["Used up", "muted"], cancelled: ["Cancelled", "danger"] };

function History({ subscriptions }) {
  // Abandoned checkouts (still pending_payment) aren't purchases — they're left out.
  const rows = subscriptions.filter((s) => s.status !== "pending_payment");
  if (rows.length === 0) return <Empty>No purchases yet.</Empty>;
  return (
    <View className="overflow-hidden rounded-xl border border-border bg-white">
      {rows.map((s, i) => {
        const [label, variant] = STATUS[s.status] ?? [s.status, "muted"];
        return (
          <View key={s._id} className={`gap-1 px-4 py-3 ${i ? "border-t border-border" : ""}`}>
            <View className="flex-row items-center gap-2">
              <Text className="flex-1 font-semibold">
                {s.plan.name} <Text className="text-muted-foreground">· {s.plan.couponAllocation.toLocaleString("en-IN")} coupons</Text>
              </Text>
              <Badge variant={variant}>{label}</Badge>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-muted-foreground">
                {formatDate(s.activatedAt ?? s.createdAt)} · {s.method === "manual" ? "Paid to Yulo directly" : "Online (Razorpay)"}
              </Text>
              <Text className="font-semibold">{formatPaise(s.paidPaise ?? s.amount.totalPaise)}</Text>
            </View>
            {s.reference ? (
              <Text className="text-xs text-muted-foreground" style={{ fontFamily: "monospace" }}>
                Ref: {s.reference}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function LoadError({ error, onRetry }) {
  return (
    <Notice tone="error" action={<Button size="sm" variant="outline" className="mt-2 self-start" onPress={() => onRetry()}>Try again</Button>}>
      {errorMessage(error, "Could not load this.")}
    </Notice>
  );
}
