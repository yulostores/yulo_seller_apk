import { forwardRef, useState } from "react";
import { TextInput } from "react-native";

import { cn } from "../../lib/utils";

const Input = forwardRef(function Input(
  { className, invalid, style, onFocus, onBlur, ...props },
  ref,
) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      ref={ref}
      placeholderTextColor="#9b9089"
      className={cn(
        "h-11 rounded-lg border bg-white px-3 font-inter text-sm text-foreground",
        invalid ? "border-red-500" : focused ? "border-accent" : "border-input",
        className,
      )}
      style={[{ includeFontPadding: false }, style]}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      {...props}
    />
  );
});
export default Input;
