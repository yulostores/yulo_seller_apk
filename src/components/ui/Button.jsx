import { isValidElement, Children } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { cva } from "class-variance-authority";

import { cn } from "../../lib/utils";
import Text from "./Text";

// The website's button (components/ui/button.jsx): rounded-lg, primary red, outline, ghost, link.
const box = cva("flex-row items-center justify-center gap-2 rounded-lg", {
  variants: {
    variant: {
      default: "bg-primary",
      outline: "border border-input bg-white",
      ghost: "bg-transparent",
      destructive: "bg-destructive",
      secondary: "bg-secondary",
      link: "bg-transparent px-0",
    },
    size: {
      default: "h-11 px-4",
      sm: "h-9 px-3",
      lg: "h-14 px-6",
      icon: "h-10 w-10",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

const label = cva("font-semibold text-center", {
  variants: {
    variant: {
      default: "text-primary-foreground",
      outline: "text-foreground",
      ghost: "text-foreground",
      destructive: "text-destructive-foreground",
      secondary: "text-secondary-foreground",
      link: "text-primary",
    },
    size: { default: "text-sm", sm: "text-[13px]", lg: "text-base", icon: "text-sm" },
  },
  defaultVariants: { variant: "default", size: "default" },
});

export const ICON_COLOR = {
  default: "#fff",
  destructive: "#fff",
  outline: "#2b1d12",
  ghost: "#2b1d12",
  secondary: "#2b1d12",
  link: "#A4161A",
};

/**
 * <Button icon={Plus}>New offer</Button>. `icon` is a lucide component; `busy` shows a spinner.
 * Strings (and mixed text) are wrapped in <Text>; any element child is rendered as is.
 */
export default function Button({
  children,
  variant = "default",
  size = "default",
  disabled,
  busy,
  icon: Icon,
  className,
  textClassName,
  onPress,
  ...props
}) {
  const off = disabled || busy;
  const color = ICON_COLOR[variant] ?? "#fff";
  const textual = Children.toArray(children).every((c) => !isValidElement(c));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(off) }}
      onPress={off ? undefined : onPress}
      className={cn(box({ variant, size }), off && "opacity-50", className)}
      style={({ pressed }) => (pressed && !off ? { opacity: 0.8 } : null)}
      {...props}
    >
      {busy ? <ActivityIndicator size="small" color={color} /> : Icon ? <Icon size={size === "lg" ? 20 : 16} color={color} /> : null}
      {children == null ? null : textual ? (
        <Text className={cn(label({ variant, size }), textClassName)}>{children}</Text>
      ) : (
        <View className="flex-row items-center gap-2">{children}</View>
      )}
    </Pressable>
  );
}
