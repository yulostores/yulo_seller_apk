import { useState } from "react";
import { View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, MessageSquareText, XCircle } from "lucide-react-native";

import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Empty, LoadState } from "../../components/Feedback";
import { CouponList } from "../../components/CouponRows";
import { smsApi } from "../../api/seller.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/dates";
import { formatPaise } from "../../lib/money";
import { openRazorpayCheckout, RazorpayCancelledError, RazorpayUnavailableError } from "../../lib/razorpay";

const CREDITS_KEY = ["sms-credits"];
const REMINDERS_KEY = ["reminders"];

/**
 * Reminder SMS: customers whose coupon expires soon get a text from your credits (1 credit = 1
 * SMS), automatically each morning. Buy credit packs here; see who was reminded. No phone numbers.
 */
export default function RemindersScreen() {
  const credits = useQuery({ queryKey: CREDITS_KEY, queryFn: smsApi.credits });
  const reminders = useQuery({ queryKey: REMINDERS_KEY, queryFn: smsApi.reminders });

  return (
    <Screen onRefresh={() => Promise.all([credits.refetch(), reminders.refetch()])}>
      <LoadState query={credits} errorText="Could not load your SMS credits.">
        {(c) => <CreditsCard credits={c} />}
      </LoadState>
      <LoadState query={reminders} errorText="Could not load reminders.">
        {(r) => (
          <View className="gap-5">
            <Card>
              <CardHeader>
                <CardTitle>Expiring in the next {r.reminderLeadDays} days</CardTitle>
              </CardHeader>
              <CardContent>
                {r.expiringSoon.length === 0 ? (
                  <Empty>No coupons are about to expire.</Empty>
                ) : (
                  <View className="gap-2">
                    <CouponList rows={r.expiringSoon} columns={["customer", "offer", "expiresAt"]} label="Coupons expiring soon" />
                    <Text className="text-xs text-muted-foreground">
                      {r.expiringSoon.filter((x) => x.reminded).length} of {r.expiringSoon.length} already reminded.
                    </Text>
                  </View>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Sent</CardTitle>
              </CardHeader>
              <CardContent>
                {r.sent.length === 0 ? (
                  <Empty>No reminders sent yet.</Empty>
                ) : (
                  <View accessibilityLabel="Sent reminders">
                    {r.sent.map((s, i) => (
                      <View key={i} className={`flex-row items-center gap-3 py-2.5 ${i ? "border-t border-border" : ""}`}>
                        <MessageSquareText size={16} color="#8a8a8a" />
                        <Text className="flex-1">{s.customerName ?? "Customer"}</Text>
                        <Text className="text-muted-foreground">{formatDate(s.sentAt ?? s.at)}</Text>
                        <Badge variant={s.status === "sent" ? "ok" : s.status === "failed" ? "danger" : "muted"}>
                          {s.status === "sent" ? "Sent" : s.status === "failed" ? "Not delivered" : "Sending"}
                        </Badge>
                      </View>
                    ))}
                  </View>
                )}
              </CardContent>
            </Card>
          </View>
        )}
      </LoadState>
    </Screen>
  );
}

function CreditsCard({ credits }) {
  const { session } = useSellerAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState({ name: "idle" });
  const busy = state.name === "working";

  async function buy(pack) {
    setState({ name: "working", credits: pack.credits });
    let started;
    try {
      started = await smsApi.buy(pack.credits);
    } catch (err) {
      return setState({ name: "error", message: errorMessage(err, "Could not start the purchase.") });
    }
    try {
      if (!started.razorpayOrder && started.paymentSimulated) await smsApi.simulate(started.purchase._id);
      else {
        const fields = await openRazorpayCheckout(started.razorpayOrder, {
          description: `${pack.credits} reminder SMS credits`,
          prefill: { contact: session?.user?.phone ? `+91${session.user.phone}` : undefined, name: session?.user?.name },
        });
        await smsApi.verify(started.purchase._id, fields);
      }
      setState({ name: "done", credits: pack.credits });
      queryClient.invalidateQueries({ queryKey: CREDITS_KEY });
      queryClient.invalidateQueries({ queryKey: REMINDERS_KEY });
    } catch (err) {
      if (err instanceof RazorpayUnavailableError) return setState({ name: "error", message: err.message });
      if (err instanceof RazorpayCancelledError)
        return setState({
          name: "error",
          message: err.failureReason ? `Payment failed: ${err.failureReason}.` : "Payment cancelled. Nothing was charged.",
        });
      if (err?.code === "PAYMENT_VERIFICATION_FAILED")
        return setState({ name: "error", message: "The payment couldn't be accepted. If money left your account, it will be refunded." });
      setState({ name: "error", message: "We couldn't confirm the payment yet. If it went through, your credits appear within a few minutes." });
      queryClient.invalidateQueries({ queryKey: CREDITS_KEY });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>SMS credits</CardTitle>
        <Text className="text-muted-foreground">
          1 credit = 1 SMS · <Text className="font-semibold text-foreground">{formatPaise(credits.perSms.totalPaise)}</Text> per SMS incl. GST
        </Text>
      </CardHeader>
      <CardContent className="gap-4">
        <Text>
          <Text className="text-3xl font-semibold" testID="credit-balance">
            {credits.balance.toLocaleString("en-IN")}
          </Text>{" "}
          <Text className="text-muted-foreground">credits left</Text>
        </Text>
        {credits.balance === 0 ? <Text className="text-muted-foreground">With no credits, no reminders are sent.</Text> : null}
        {credits.available ? (
          <View className="gap-3">
            {credits.packs.map((p) => (
              <View key={p.credits} className="flex-row items-center gap-3 rounded-xl border border-border p-4" testID={`pack-${p.credits}`}>
                <View className="flex-1">
                  <Text className="font-semibold">{p.credits.toLocaleString("en-IN")} SMS</Text>
                  <Text className="text-muted-foreground">
                    {formatPaise(p.pricePaise)} + GST {formatPaise(p.gstPaise)}
                  </Text>
                  <Text className="mt-1 text-lg font-bold">{formatPaise(p.totalPaise)}</Text>
                </View>
                <Button disabled={busy} busy={busy && state.credits === p.credits} onPress={() => buy(p)}>
                  {busy && state.credits === p.credits ? "Working…" : `Buy ${p.credits}`}
                </Button>
              </View>
            ))}
          </View>
        ) : (
          <View className="rounded-xl bg-secondary p-3">
            <Text className="text-muted-foreground">Reminder SMS are coming soon — credit packs will be on sale here.</Text>
          </View>
        )}
        {state.name === "done" ? (
          <View className="flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#2E7D32" />
            <Text className="text-brand-green">{state.credits} credits added.</Text>
          </View>
        ) : null}
        {state.name === "error" ? (
          <View accessibilityRole="alert" className="flex-row items-start gap-2">
            <XCircle size={16} color="#B11226" style={{ marginTop: 2 }} />
            <Text className="flex-1 text-brand-maroon">{state.message}</Text>
          </View>
        ) : null}
      </CardContent>
    </Card>
  );
}
