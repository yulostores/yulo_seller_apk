// What the counter reads after a lookup or redeem is refused — the website's rules
// (yulo_seller/src/screens/redeem/RedeemPage.jsx#outcomeFor). `icon` names a lucide icon.
import { errorMessage } from "./errors.js";
import { formatDate } from "./dates.js";

export const timeIst = (value) =>
  value
    ? new Date(value).toLocaleTimeString("en-IN", {
        hour: "numeric",
        minute: "2-digit",
        timeZone: "Asia/Kolkata",
      })
    : "";
export const whenIst = (value) =>
  value ? `${timeIst(value)}, ${formatDate(value)}` : "";

/**
 * Turns a refusal (from lookup or redeem) into what the counter should read. `coupon` is the
 * lookup result when there is one (its status explains redeemed / expired / void without a call).
 */
export function outcomeFor(err, coupon = null) {
  const code = err?.code;
  if (code === "COUPON_ALREADY_REDEEMED" || coupon?.status === "redeemed") {
    const d = err?.details ?? coupon ?? {};
    return {
      tone: "error",
      icon: "XCircle",
      title: "Already redeemed",
      text: d.redeemedAt
        ? `Used ${whenIst(d.redeemedAt)}${d.redeemedByName ? ` by ${d.redeemedByName}` : ""}.`
        : "This coupon has already been used.",
    };
  }
  if (code === "COUPON_EXPIRED" || coupon?.status === "expired") {
    const at = err?.details?.expiresAt ?? coupon?.expiresAt;
    return {
      tone: "error",
      icon: "Clock",
      title: "Expired",
      text: at
        ? `This coupon expired on ${formatDate(at)}.`
        : "This coupon has expired.",
    };
  }
  if (code === "COUPON_VOID" || coupon?.status === "void") {
    return {
      tone: "error",
      icon: "XCircle",
      title: "No longer valid",
      text: "The order this coupon came with was refunded, so it can't be used.",
    };
  }
  if (code === "COUPON_NOT_FOUND") {
    return {
      tone: "warn",
      icon: "Search",
      title: "Code not found",
      text: "No coupon with this code for your business. Check the code with the customer.",
    };
  }
  if (code === "PHONE_MISMATCH") {
    return {
      tone: "warn",
      icon: "ShieldAlert",
      title: "Phone number doesn't match",
      text: "Those last 4 digits aren't the customer's. Ask them to check their number.",
    };
  }
  if (code === "PHONE_CHECK_REQUIRED") {
    return {
      tone: "warn",
      icon: "ShieldAlert",
      title: "Phone check needed",
      text: "Ask the customer for the last 4 digits of their mobile number.",
    };
  }
  if (code === "REDEEM_LOCKED") {
    return {
      tone: "error",
      icon: "AlertTriangle",
      title: "Paused for 15 minutes",
      text: "Too many wrong codes were tried. Redemption is paused for a while — check codes carefully.",
    };
  }
  if (code === "RATE_LIMITED") {
    return {
      tone: "warn",
      icon: "AlertTriangle",
      title: "Slow down",
      text: "Too many checks in a minute. Wait a moment and try again.",
    };
  }
  return {
    tone: "error",
    icon: "AlertTriangle",
    title: "Something went wrong",
    text: errorMessage(err, "Please try again."),
  };
}

