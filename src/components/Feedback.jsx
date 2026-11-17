import { ActivityIndicator, View } from "react-native";
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react-native";

import Button from "./ui/Button";
import Text from "./ui/Text";
import { cn } from "../lib/utils";
import { errorMessage } from "../lib/errors";

export function FormError({ message }) {
  if (!message) return null;
  return (
    <View accessibilityRole="alert" className="rounded-lg border border-brand-maroon/20 bg-[#FCE9E4] px-3 py-2">
      <Text className="text-sm text-brand-maroon">{message}</Text>
    </View>
  );
}

export function Spinner({ label = "Loading…", className }) {
  return (
    <View accessibilityRole="progressbar" className={cn("flex-row items-center justify-center gap-2 py-10", className)}>
      <ActivityIndicator size="small" color="#A4161A" />
      <Text className="text-sm text-muted-foreground">{label}</Text>
    </View>
  );
}

export function FullPageSpinner({ label }) {
  return (
    <View className="flex-1 items-center justify-center bg-brand-page">
      <Spinner label={label} />
    </View>
  );
}

/** Loading / error-with-retry for a query; renders children(data) once it has data. */
export function LoadState({ query, children, errorText = "Could not load this." }) {
  if (query.isLoading) return <Spinner />;
  if (query.isError) {
    return (
      <View accessibilityRole="alert" className="rounded-xl border border-brand-maroon/20 bg-[#FCE9E4] p-4">
        <Text className="text-sm text-brand-maroon">{errorMessage(query.error, errorText)}</Text>
        <Button size="sm" variant="outline" className="mt-3 self-start" onPress={() => query.refetch()}>
          Try again
        </Button>
      </View>
    );
  }
  return children(query.data);
}

export function Empty({ children, className }) {
  return (
    <View className={cn("rounded-xl border border-dashed border-border p-6", className)}>
      <Text className="text-center text-sm text-muted-foreground">{children}</Text>
    </View>
  );
}

const TONES = {
  ok: ["border-brand-green/30 bg-[#E8F5EC]", "text-brand-green", "#2E7D32", CheckCircle2],
  warn: ["border-brand-orange/30 bg-[#FFF3E0]", "text-[#8a3a0a]", "#8a3a0a", Info],
  error: ["border-brand-maroon/20 bg-[#FCE9E4]", "text-brand-maroon", "#B11226", XCircle],
  alert: ["border-brand-orange/30 bg-[#FFF3E0]", "text-[#8a3a0a]", "#D9480F", AlertTriangle],
};

/** A coloured message box: tone ok | warn | error | alert. `icon` overrides the tone's icon. */
export function Notice({ tone = "warn", icon, title, children, action, className }) {
  const [box, text, color, ToneIcon] = TONES[tone] ?? TONES.warn;
  const Icon = icon ?? ToneIcon;
  return (
    <View accessibilityRole={tone === "ok" ? undefined : "alert"} className={cn("flex-row gap-3 rounded-xl border p-4", box, className)}>
      <Icon size={18} color={color} style={{ marginTop: 1 }} />
      <View className="flex-1 gap-1">
        {title ? <Text className={cn("font-semibold", text)}>{title}</Text> : null}
        {typeof children === "string" ? <Text className={cn("text-sm", text)}>{children}</Text> : children}
        {action}
      </View>
    </View>
  );
}

/** A headline number: label, value, optional note. */
export function StatTile({ label, value, note, className, testID }) {
  return (
    <View testID={testID} className={cn("rounded-2xl border border-border bg-white p-4", className)}>
      <Text className="text-xs font-medium text-muted-foreground">{label}</Text>
      <Text className="mt-1 text-2xl font-semibold text-brand-dark">{value}</Text>
      {note ? <Text className="mt-0.5 text-xs text-muted-foreground">{note}</Text> : null}
    </View>
  );
}

export const formatCount = (n) => (Number.isFinite(n) ? n.toLocaleString("en-IN") : "—");
export const formatRate = (n) => (Number.isFinite(n) ? `${n}%` : "—");

/** Label–value rows (profile, review). */
export function Facts({ rows, className }) {
  return (
    <View className={className}>
      {rows.map(([k, v], i) => (
        <View key={`${k}-${i}`} className={cn("flex-row justify-between gap-4 py-2", i > 0 && "border-t border-border")}>
          <Text className="text-muted-foreground">{k}</Text>
          <Text className="flex-1 text-right font-medium">{v || "—"}</Text>
        </View>
      ))}
    </View>
  );
}
