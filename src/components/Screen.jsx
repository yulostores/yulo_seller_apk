import { useState } from "react";
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";

import Text from "./ui/Text";
import { cn } from "../lib/utils";

/**
 * A scrolling page. `onRefresh` (async) adds pull-to-refresh; `title` adds the page heading.
 * `safeTop` pads for the status bar on screens without a header (sign-in, status, onboarding).
 */
export default function Screen({ children, title, onRefresh, safeTop = false, className, contentClassName, scrollRef }) {
  const [refreshing, setRefreshing] = useState(false);
  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
        }
      }
    : undefined;
  const body = (
    <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView
        ref={scrollRef}
        className={cn("flex-1 bg-brand-page", className)}
        contentContainerClassName={cn("gap-5 px-4 pb-10 pt-5", contentClassName)}
        keyboardShouldPersistTaps="handled"
        refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} colors={["#A4161A"]} /> : undefined}
      >
        {title ? <Text className="text-2xl font-bold text-brand-dark">{title}</Text> : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
  return safeTop ? (
    <SafeAreaView edges={["top", "left", "right"]} className="flex-1 bg-brand-page">
      {body}
    </SafeAreaView>
  ) : (
    body
  );
}

export const GRADIENT = ["#A4161A", "#D9480F"];

/** The brand mark: a red→orange tile and "Yulo Partner". */
export function Logo({ size = 28, light = false }) {
  return (
    <View className="flex-row items-center gap-2">
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: size, height: size, borderRadius: size / 4 }} />
      <Text className={cn("text-base font-bold", light ? "text-white" : "text-brand-dark")}>Yulo Partner</Text>
    </View>
  );
}

/** A thin progress bar in the brand gradient. `percent` 0–100. */
export function ProgressBar({ percent, label }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      className="h-2.5 overflow-hidden rounded-full bg-secondary"
    >
      <LinearGradient colors={GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: "100%", width: `${percent}%`, borderRadius: 999 }} />
    </View>
  );
}
