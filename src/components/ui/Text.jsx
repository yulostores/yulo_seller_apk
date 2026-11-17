import { Text as RNText } from "react-native";

import { cn } from "../../lib/utils";

// Every piece of text goes through this wrapper (RN has no <body> to inherit font and colour from).
// Inter ships as one file per weight, so `font-medium/semibold/bold` pick the family — a
// fontWeight on a custom font makes Android fall back to Roboto.
const WEIGHTS = [
  [/\bfont-bold\b/, "font-inter-bold"],
  [/\bfont-extrabold\b/, "font-inter-bold"],
  [/\bfont-semibold\b/, "font-inter-semibold"],
  [/\bfont-medium\b/, "font-inter-medium"],
];

export function weighted(className = "") {
  let out = className;
  for (const [re, family] of WEIGHTS) out = out.replace(re, family);
  return out;
}

export default function Text({ className, ...props }) {
  return (
    <RNText
      className={cn("font-inter text-sm text-foreground", weighted(className ?? ""))}
      {...props}
    />
  );
}
