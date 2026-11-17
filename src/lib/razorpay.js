import { NativeModules, TurboModuleRegistry } from "react-native";

// Razorpay Checkout on a phone: react-native-razorpay, a native module. It is in the installed
// app (the APK), not in Expo Go — there `isRazorpayAvailable()` is false and the screens say so.
// The website's flow is unchanged: the backend creates the order ({ id, amount, currency, keyId })
// and verifies the signature afterwards.

export function isRazorpayAvailable() {
  try {
    return (
      TurboModuleRegistry.get("RNRazorpayCheckout") != null ||
      NativeModules.RNRazorpayCheckout != null
    );
  } catch {
    return NativeModules.RNRazorpayCheckout != null;
  }
}

/** The payer closed Checkout, or a payment inside it failed. */
export class RazorpayCancelledError extends Error {
  constructor(failureReason = null) {
    super(failureReason ? `Payment failed: ${failureReason}` : "Payment was cancelled");
    this.name = "RazorpayCancelledError";
    this.failureReason = failureReason;
  }
}

export class RazorpayUnavailableError extends Error {
  constructor() {
    super(
      "Online payment works in the installed Yulo Partner app. In Expo Go, pay from the website, or pay Yulo directly.",
    );
    this.name = "RazorpayUnavailableError";
  }
}

/** Resolves with { razorpay_payment_id, razorpay_order_id, razorpay_signature }. */
export async function openRazorpayCheckout(
  razorpayOrder,
  { name = "Yulo Partner", description, prefill } = {},
) {
  if (!isRazorpayAvailable()) throw new RazorpayUnavailableError();
  const mod = require("react-native-razorpay");
  const RazorpayCheckout = mod?.default ?? mod;
  try {
    const res = await RazorpayCheckout.open({
      key: razorpayOrder.keyId,
      order_id: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      name,
      description,
      prefill: Object.fromEntries(Object.entries(prefill ?? {}).filter(([, v]) => v)),
      theme: { color: "#A4161A" },
    });
    return {
      razorpay_payment_id: res.razorpay_payment_id,
      razorpay_order_id: res.razorpay_order_id,
      razorpay_signature: res.razorpay_signature,
    };
  } catch (err) {
    // react-native-razorpay rejects with { code, description }: code 0/2 = closed by the payer.
    const description =
      err?.description ?? err?.error?.description ?? (typeof err?.message === "string" ? err.message : null);
    const closed = err?.code === 0 || err?.code === 2 || /cancel/i.test(String(description ?? ""));
    throw new RazorpayCancelledError(closed ? null : description || "the payment didn't go through");
  }
}
