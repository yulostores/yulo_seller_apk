import { useCallback, useRef, useState } from "react";
import { TextInput, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock, QrCode, Search, ShieldAlert, XCircle } from "lucide-react-native";

import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Label } from "../../components/Field";
import { Notice } from "../../components/Feedback";
import { redeemApi } from "../../api/seller.api";
import { formatDate } from "../../lib/dates";
import { cleanCode, codeFromQr, displayCode, isCompleteCode } from "../../lib/couponCode";
import { outcomeFor, timeIst } from "../../lib/redeemOutcome";
import { QrScanner } from "./QrScanner";

const TODAY_KEY = ["redeem-today"];
const ICONS = { AlertTriangle, Clock, QrCode, Search, ShieldAlert, XCircle };

/**
 * Redeem Coupon — at the counter: type or scan the code, see the offer, confirm. Big targets for a
 * thumb; the code field takes the keyboard straight away.
 */
export default function RedeemScreen() {
  const queryClient = useQueryClient();
  const inputRef = useRef(null);
  const redeemingRef = useRef(false); // a second tap on Confirm while the first is in flight does nothing
  const [code, setCode] = useState("");
  const [step, setStep] = useState({ name: "enter" }); // enter | checking | preview | redeeming | done
  const [outcome, setOutcome] = useState(null);
  const [phoneLast4, setPhoneLast4] = useState("");
  const [scanning, setScanning] = useState(false);
  const today = useQuery({ queryKey: TODAY_KEY, queryFn: redeemApi.today, refetchInterval: 60_000 });

  const reset = () => {
    setCode("");
    setPhoneLast4("");
    setOutcome(null);
    setStep({ name: "enter" });
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  async function check(theCode = code) {
    setOutcome(null);
    if (!isCompleteCode(theCode)) {
      setOutcome({ tone: "warn", icon: "Search", title: "Check the code", text: "Coupon codes are 10 letters and numbers." });
      return;
    }
    setStep({ name: "checking" });
    try {
      const coupon = await redeemApi.lookup(theCode);
      setPhoneLast4("");
      if (coupon.status !== "issued") setOutcome(outcomeFor(null, coupon));
      setStep({ name: "preview", coupon });
    } catch (err) {
      setOutcome(outcomeFor(err));
      setStep({ name: "enter" });
    }
  }

  async function confirm() {
    if (redeemingRef.current) return;
    const coupon = step.coupon;
    if (coupon.needsPhoneCheck && !/^\d{4}$/.test(phoneLast4)) {
      setOutcome(outcomeFor({ code: "PHONE_CHECK_REQUIRED" }));
      return;
    }
    redeemingRef.current = true;
    setOutcome(null);
    setStep({ name: "redeeming", coupon });
    try {
      const redeemed = await redeemApi.redeem(coupon.code, phoneLast4 || undefined);
      setStep({ name: "done", coupon: redeemed });
      queryClient.invalidateQueries({ queryKey: TODAY_KEY });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (err) {
      setOutcome(outcomeFor(err, null));
      const retryable = ["PHONE_MISMATCH", "PHONE_CHECK_REQUIRED", "RATE_LIMITED"].includes(err?.code);
      setStep(retryable ? { name: "preview", coupon } : { name: "enter" });
      if (err?.code === "COUPON_ALREADY_REDEEMED") queryClient.invalidateQueries({ queryKey: TODAY_KEY });
    } finally {
      redeemingRef.current = false;
    }
  }

  const onScan = useCallback((text) => {
    setScanning(false);
    const scanned = codeFromQr(text);
    if (!scanned) {
      setOutcome({
        tone: "warn",
        icon: "QrCode",
        title: "Not a Yulo coupon",
        text: "That QR code isn't a coupon code. Ask the customer to open the coupon in the Yulo app.",
      });
      return;
    }
    setCode(scanned);
    check(scanned);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen title="Redeem Coupon" onRefresh={today.refetch}>
      {step.name === "done" ? (
        <Success coupon={step.coupon} onNext={reset} />
      ) : (
        <Card>
          <CardContent className="gap-4 p-4">
            {step.name === "enter" || step.name === "checking" ? (
              <View className="gap-3">
                <Label>Coupon code</Label>
                <TextInput
                  ref={inputRef}
                  accessibilityLabel="Coupon code"
                  value={displayCode(code)}
                  onChangeText={(t) => {
                    setCode(cleanCode(t));
                    setOutcome(null);
                  }}
                  onSubmitEditing={() => check()}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  autoComplete="off"
                  keyboardType="visible-password"
                  returnKeyType="search"
                  placeholder="ABCDE-23456"
                  placeholderTextColor="#b5aaa3"
                  className="h-16 rounded-xl border-2 border-input bg-white px-4 text-center text-2xl text-foreground"
                  style={{ fontFamily: "monospace", letterSpacing: 4 }}
                />
                <View className="flex-row gap-3">
                  <Button variant="outline" size="lg" className="flex-1" icon={QrCode} onPress={() => setScanning(true)}>
                    Scan QR
                  </Button>
                  <Button size="lg" className="flex-1" busy={step.name === "checking"} disabled={code.length === 0} onPress={() => check()}>
                    {step.name === "checking" ? "Checking…" : "Check code"}
                  </Button>
                </View>
              </View>
            ) : (
              <Preview
                coupon={step.coupon}
                busy={step.name === "redeeming"}
                phoneLast4={phoneLast4}
                setPhoneLast4={setPhoneLast4}
                onConfirm={confirm}
                onCancel={reset}
              />
            )}
            {outcome ? <Outcome outcome={outcome} /> : null}
          </CardContent>
        </Card>
      )}

      {scanning ? <QrScanner onScan={onScan} onClose={() => setScanning(false)} /> : null}

      <TodayList today={today} />
    </Screen>
  );
}

const STATUS = {
  issued: ["Valid", "ok"],
  redeemed: ["Already used", "danger"],
  expired: ["Expired", "muted"],
  void: ["Not valid", "danger"],
};

function Preview({ coupon, busy, phoneLast4, setPhoneLast4, onConfirm, onCancel }) {
  const [label, variant] = STATUS[coupon.status] ?? [coupon.status, "muted"];
  const usable = coupon.status === "issued";
  return (
    <View className="gap-4" testID="coupon-preview">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1">
          <Text className="text-sm text-muted-foreground" style={{ fontFamily: "monospace" }}>
            {displayCode(coupon.code)}
          </Text>
          <Text className="text-xl font-bold">{coupon.offerTitle}</Text>
          {coupon.category ? <Text className="text-muted-foreground">{coupon.category}</Text> : null}
        </View>
        <Badge variant={variant}>{label}</Badge>
      </View>
      {coupon.terms ? (
        <View className="rounded-lg bg-secondary p-3">
          <Text>{coupon.terms}</Text>
        </View>
      ) : null}
      <View className="flex-row gap-3">
        <View className="flex-1">
          <Text className="text-muted-foreground">Customer</Text>
          <Text className="text-lg font-semibold">{coupon.customerFirstName ?? "—"}</Text>
        </View>
        <View className="flex-1">
          <Text className="text-muted-foreground">Valid until</Text>
          <Text className="text-lg font-semibold">{formatDate(coupon.expiresAt)}</Text>
        </View>
      </View>
      {usable && coupon.needsPhoneCheck ? (
        <View>
          <Label>Last 4 digits of the customer&apos;s mobile</Label>
          <TextInput
            accessibilityLabel="Last 4 digits of the customer's mobile"
            keyboardType="number-pad"
            maxLength={4}
            value={phoneLast4}
            onChangeText={(t) => setPhoneLast4(t.replace(/\D/g, "").slice(0, 4))}
            className="mt-2 h-14 rounded-xl border-2 border-input bg-white px-4 text-center text-2xl text-foreground"
            style={{ fontFamily: "monospace", letterSpacing: 10 }}
            autoFocus
          />
        </View>
      ) : null}
      <View className="flex-row gap-3">
        <Button variant="outline" size="lg" className="flex-1" onPress={onCancel} disabled={busy}>
          {usable ? "Cancel" : "Check another"}
        </Button>
        {usable ? (
          <Button size="lg" className="flex-1" onPress={onConfirm} busy={busy}>
            {busy ? "Redeeming…" : "Confirm redeem"}
          </Button>
        ) : null}
      </View>
    </View>
  );
}

function Outcome({ outcome }) {
  const tone = outcome.tone === "error" ? "error" : "warn";
  return (
    <Notice tone={tone} icon={ICONS[outcome.icon] ?? AlertTriangle} title={outcome.title}>
      {outcome.text}
    </Notice>
  );
}

function Success({ coupon, onNext }) {
  return (
    <Card className="border-brand-green/30">
      <CardContent className="items-center gap-4 p-6">
        <CheckCircle2 size={64} color="#2E7D32" />
        <Text className="text-2xl font-bold text-brand-green">Redeemed</Text>
        <View className="items-center">
          <Text className="text-center text-lg font-semibold">{coupon.offerTitle}</Text>
          <Text className="text-muted-foreground">
            {coupon.customerFirstName ? `for ${coupon.customerFirstName} · ` : ""}
            {timeIst(coupon.redeemedAt)}
          </Text>
          <Text className="mt-1 text-xs text-muted-foreground" style={{ fontFamily: "monospace" }}>
            {displayCode(coupon.code)}
          </Text>
        </View>
        <Button size="lg" className="self-stretch" onPress={onNext}>
          Redeem another
        </Button>
      </CardContent>
    </Card>
  );
}

function TodayList({ today }) {
  const data = today.data;
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Today&apos;s redemptions</CardTitle>
        {data ? <Badge variant="muted">{String(data.count)}</Badge> : null}
      </CardHeader>
      <CardContent>
        {today.isLoading ? (
          <Text className="text-muted-foreground">Loading…</Text>
        ) : today.isError ? (
          <Text className="text-red-700">
            Couldn&apos;t load today&apos;s list.{" "}
            <Text className="text-red-700 underline" onPress={() => today.refetch()}>
              Try again
            </Text>
          </Text>
        ) : data.redemptions.length === 0 ? (
          <Text className="text-muted-foreground">
            {data.scope === "mine" ? "You haven't redeemed any coupons today." : "No coupons redeemed today yet."}
          </Text>
        ) : (
          <View accessibilityLabel="Today's redemptions">
            {data.redemptions.map((r, i) => (
              <View key={r.code} className={`flex-row items-center gap-3 py-2.5 ${i ? "border-t border-border" : ""}`}>
                <Text className="w-16 text-muted-foreground">{timeIst(r.redeemedAt)}</Text>
                <View className="min-w-0 flex-1">
                  <Text className="font-medium" numberOfLines={1}>
                    {r.offerTitle}
                  </Text>
                  <Text className="text-xs text-muted-foreground">
                    {r.customerFirstName ?? "Customer"}
                    {data.scope === "business" && r.redeemedByName ? ` · by ${r.redeemedByName}` : ""}
                  </Text>
                </View>
                <Text className="text-xs text-muted-foreground" style={{ fontFamily: "monospace" }}>
                  {displayCode(r.code)}
                </Text>
              </View>
            ))}
          </View>
        )}
      </CardContent>
    </Card>
  );
}
