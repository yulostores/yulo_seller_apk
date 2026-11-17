import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as SecureStore from "expo-secure-store";
import { Check } from "lucide-react-native";

import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import { Card, CardContent } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Notice, Spinner } from "../../components/Feedback";
import { onboardingApi } from "../../api/seller.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { cn } from "../../lib/utils";
import { resumeStep, STEPS } from "../../lib/validate";
import { BusinessStep } from "./BusinessStep";
import { OwnerStep } from "./OwnerStep";
import { TeamStep } from "./TeamStep";
import { DocumentsStep } from "./DocumentsStep";
import { ReviewStep } from "./ReviewStep";

export const ONBOARDING_KEY = ["onboarding"];
const stepKey = (sellerId) => `yulo_seller_onboarding_step_${sellerId}`;
const readStep = async (sellerId) => {
  try {
    const raw = await SecureStore.getItemAsync(stepKey(sellerId));
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
};
const writeStep = (sellerId, i) => SecureStore.setItemAsync(stepKey(sellerId), String(i)).catch(() => {});

/**
 * The application: Business → Owner → Team → Documents → Review & submit. Each step saves to the
 * server on its own, so closing the app loses nothing; coming back resumes at the step last open
 * (never past the first one still incomplete).
 */
export default function OnboardingScreen({ navigation }) {
  const { session, reload } = useSellerAuth();
  const sellerId = session?.seller?._id;
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ONBOARDING_KEY, queryFn: onboardingApi.get });
  const [step, setStep] = useState(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (query.data && step === null) readStep(sellerId).then((stored) => setStep(resumeStep(query.data.missing, stored)));
  }, [query.data, step, sellerId]);
  useEffect(() => {
    if (step !== null && sellerId) writeStep(sellerId, step);
    scrollRef.current?.scrollTo?.({ y: 0, animated: false });
  }, [step, sellerId]);

  if (query.isLoading || (query.data && step === null)) return <Spinner label="Loading your application…" className="flex-1 bg-brand-page" />;
  if (query.isError) {
    return (
      <Screen>
        <Notice tone="error">{errorMessage(query.error, "Could not load your application.")}</Notice>
        <Button onPress={() => query.refetch()}>Try again</Button>
      </Screen>
    );
  }
  const form = query.data;
  if (!form.editable) {
    return (
      <Screen>
        <Text className="text-muted-foreground">Your business is approved — its details are on the Profile page.</Text>
      </Screen>
    );
  }

  const saved = (view, next = step + 1) => {
    queryClient.setQueryData(ONBOARDING_KEY, view);
    setStep(Math.min(next, STEPS.length - 1));
  };

  const submitted = async (view) => {
    queryClient.setQueryData(ONBOARDING_KEY, view);
    queryClient.invalidateQueries({ queryKey: ["seller-status"] });
    SecureStore.deleteItemAsync(stepKey(sellerId)).catch(() => {});
    await reload().catch(() => {});
    navigation.navigate("Status");
  };

  const done = (i) => {
    const key = STEPS[i].key;
    if (key === "business") return !form.missing.includes("business");
    if (key === "owner") return !form.missing.includes("owner");
    if (key === "team") return (form.employees ?? []).length > 0;
    if (key === "documents") return !form.missing.some((m) => m.startsWith("document:"));
    return false;
  };

  return (
    <Screen scrollRef={scrollRef}>
      {form.status === "rejected" && form.rejectionReason ? <Notice tone="error">{`Yulo's note: ${form.rejectionReason}`}</Notice> : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2" accessibilityLabel="Steps">
        {STEPS.map((s, i) => (
          <Pressable
            key={s.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: i === step }}
            onPress={() => setStep(i)}
            className={cn(
              "flex-row items-center gap-1.5 rounded-full border px-3 py-1.5",
              i === step ? "border-primary bg-primary" : done(i) ? "border-brand-green/40 bg-[#E8F5EC]" : "border-border bg-white",
            )}
          >
            {done(i) && i !== step ? <Check size={14} color="#2E7D32" /> : null}
            <Text className={cn("text-xs font-medium", i === step ? "text-white" : done(i) ? "text-brand-green" : "text-muted-foreground")}>
              {done(i) && i !== step ? "" : `${i + 1}. `}
              {s.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      <Card>
        <CardContent className="gap-4 p-4">
          <Text className="text-lg font-bold">{STEPS[step].label}</Text>
          {step === 0 ? <BusinessStep key="b" form={form} onSaved={(v) => saved(v)} /> : null}
          {step === 1 ? <OwnerStep key="o" form={form} onSaved={(v) => saved(v)} /> : null}
          {step === 2 ? <TeamStep key="t" form={form} onSaved={(v) => saved(v)} onSkip={() => setStep(3)} /> : null}
          {step === 3 ? (
            <DocumentsStep form={form} onChanged={(v) => queryClient.setQueryData(ONBOARDING_KEY, v)} onNext={() => setStep(4)} />
          ) : null}
          {step === 4 ? <ReviewStep form={form} onEdit={setStep} onSubmitted={submitted} /> : null}
        </CardContent>
      </Card>
    </Screen>
  );
}
