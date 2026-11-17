import { useState } from "react";
import { FlatList, Modal, Platform, Pressable, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Calendar, Check, ChevronDown, X } from "lucide-react-native";

import Input from "./ui/Input";
import Text from "./ui/Text";
import { cn } from "../lib/utils";
import { formatDate } from "../lib/dates";

export function Label({ children, className }) {
  return <Text className={cn("text-sm font-medium text-foreground", className)}>{children}</Text>;
}

export function FieldError({ message }) {
  return message ? <Text className="mt-1.5 text-xs text-red-600">{message}</Text> : null;
}

export function Hint({ children }) {
  return children ? <Text className="mt-1.5 text-xs text-muted-foreground">{children}</Text> : null;
}

/** A labelled input with its hint or error under it. Extra props go to the TextInput. */
export function TextField({ label, error, hint, className, inputClassName, ...props }) {
  return (
    <View className={className}>
      <Label>{label}</Label>
      <Input className={cn("mt-2", inputClassName)} invalid={Boolean(error)} accessibilityLabel={label} {...props} />
      {hint && !error ? <Hint>{hint}</Hint> : null}
      <FieldError message={error} />
    </View>
  );
}

/** Multi-line text (offer terms). */
export function TextAreaField({ label, error, hint, rows = 4, className, ...props }) {
  return (
    <TextField
      label={label}
      error={error}
      hint={hint}
      className={className}
      multiline
      textAlignVertical="top"
      inputClassName="py-2.5"
      style={{ minHeight: rows * 22 + 20 }}
      {...props}
    />
  );
}

/**
 * The website's native <select>, as a field that opens a list. `options` = [{ value, label }];
 * `onChange(value)`. `placeholder` adds an empty choice.
 */
export function SelectField({ label, error, options, value, onChange, placeholder, disabled, className }) {
  const [open, setOpen] = useState(false);
  const chosen = options.find((o) => String(o.value) === String(value));
  const list = placeholder !== undefined ? [{ value: "", label: placeholder }, ...options] : options;
  return (
    <View className={className}>
      <Label>{label}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityHint={chosen ? chosen.label : placeholder}
        disabled={disabled}
        onPress={() => setOpen(true)}
        className={cn(
          "mt-2 h-11 flex-row items-center rounded-lg border bg-white px-3",
          error ? "border-red-500" : "border-input",
          disabled && "opacity-60",
        )}
      >
        <Text className={cn("flex-1", !chosen && "text-muted-foreground")} numberOfLines={1}>
          {chosen ? chosen.label : placeholder ?? "Choose"}
        </Text>
        <ChevronDown size={16} color="#8a8a8a" />
      </Pressable>
      <FieldError message={error} />
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 justify-end bg-black/40" onPress={() => setOpen(false)}>
          <Pressable className="max-h-[70%] rounded-t-3xl bg-white pb-6" onPress={() => {}}>
            <View className="flex-row items-center border-b border-border px-5 py-4">
              <Text className="flex-1 text-base font-semibold">{label}</Text>
              <Pressable accessibilityLabel="Close" onPress={() => setOpen(false)} hitSlop={12}>
                <X size={20} color="#555" />
              </Pressable>
            </View>
            <FlatList
              data={list}
              keyExtractor={(o) => String(o.value)}
              renderItem={({ item }) => {
                const on = String(item.value) === String(value ?? "");
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => {
                      onChange(item.value);
                      setOpen(false);
                    }}
                    className={cn("flex-row items-center px-5 py-3.5", on && "bg-secondary")}
                  >
                    <Text className={cn("flex-1 text-[15px]", on && "font-semibold text-primary")}>{item.label}</Text>
                    {on ? <Check size={18} color="#A4161A" /> : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromYmd = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
};

/** The website's <input type="date">: value and onChange use "YYYY-MM-DD" ("" = none). */
export function DateField({ label, error, hint, value, onChange, maximumDate, placeholder = "Choose a date", optional, className }) {
  const [open, setOpen] = useState(false);
  const current = fromYmd(value);
  return (
    <View className={className}>
      <Label>{label}</Label>
      <View className="mt-2 flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityHint={value ? formatDate(current) : placeholder}
          onPress={() => setOpen(true)}
          className={cn(
            "h-11 flex-1 flex-row items-center rounded-lg border bg-white px-3",
            error ? "border-red-500" : "border-input",
          )}
        >
          <Text className={cn("flex-1", !value && "text-muted-foreground")}>
            {value ? formatDate(current) : placeholder}
          </Text>
          <Calendar size={16} color="#8a8a8a" />
        </Pressable>
        {optional && value ? (
          <Pressable accessibilityLabel={`Clear ${label}`} hitSlop={8} onPress={() => onChange("")}>
            <X size={18} color="#8a8a8a" />
          </Pressable>
        ) : null}
      </View>
      {hint && !error ? <Hint>{hint}</Hint> : null}
      <FieldError message={error} />
      {open ? (
        <DateTimePicker
          mode="date"
          display={Platform.OS === "ios" ? "inline" : "default"}
          value={current ?? new Date(2000, 0, 1)}
          maximumDate={maximumDate}
          onChange={(event, picked) => {
            setOpen(false);
            if (event.type === "set" && picked) onChange(ymd(picked));
          }}
        />
      ) : null}
    </View>
  );
}

export const GENDER_OPTIONS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "other", label: "Other" },
];

/** A tick box with its label (the agreement's "I have read…"). */
export function Checkbox({ checked, onChange, children }) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      onPress={() => onChange(!checked)}
      className="flex-row items-start gap-3"
    >
      <View
        className={cn(
          "mt-0.5 h-5 w-5 items-center justify-center rounded border",
          checked ? "border-primary bg-primary" : "border-input bg-white",
        )}
      >
        {checked ? <Check size={14} color="#fff" /> : null}
      </View>
      <Text className="flex-1 leading-5">{children}</Text>
    </Pressable>
  );
}

/** A row of choices, one selected (report interval, profile tabs). */
export function Segmented({ options, value, onChange, className }) {
  return (
    <View className={cn("flex-row self-start rounded-xl border border-border bg-white p-1", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            className={cn("rounded-lg px-4 py-1.5", on && "bg-primary")}
          >
            <Text className={cn("text-sm font-medium", on ? "text-white" : "text-muted-foreground")}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
