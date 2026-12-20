// The app's shared rules — the same ones the seller website enforces (its tests cover the screens).
// Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { accessLevel, tabsFor, MORE_ITEMS } from "../src/lib/access.js";
import { isValidPhone, toPhoneDigits, sanitizePhoneInput } from "../src/lib/phone.js";
import { isValidAadhaar, isValidPan, isValidGstin, isValidPincode } from "../src/lib/kyc.js";
import { cleanCode, codeFromQr, displayCode, isCompleteCode } from "../src/lib/couponCode.js";
import { formatPaise, formatRupees } from "../src/lib/money.js";
import { planHeading } from "../src/lib/plans.js";
import { errorMessage, fieldError } from "../src/lib/errors.js";
import { validateBusiness, validateOwner, validateTeam, fileError, requiredDocuments, resumeStep } from "../src/lib/validate.js";
import { validateOffer, offerBody, audienceLabel, COUPON_VALIDITY_DAYS } from "../src/lib/offers.js";
import { reportQuery } from "../src/lib/reportQuery.js";
import { outcomeFor } from "../src/lib/redeemOutcome.js";
import { normaliseApiBase } from "../src/api/config.js";

const session = (role, status = "active") => ({ user: { role }, seller: { status } });

test("access: who gets which tabs", () => {
  assert.equal(accessLevel(null), "anonymous");
  assert.equal(accessLevel(session("owner", "pending")), "unapproved");
  assert.equal(accessLevel(session("owner", "rejected")), "unapproved");
  assert.equal(accessLevel(session("manager", "suspended")), "suspended");
  assert.equal(accessLevel(session("employee")), "employee");
  assert.deepEqual(tabsFor(session("employee")), ["Redeem", "Account"]);
  assert.deepEqual(tabsFor(session("owner")), ["Dashboard", "Redeem", "Reports", "Offers", "More"]);
  assert.deepEqual(tabsFor(session("manager")), ["Dashboard", "Redeem", "Reports", "Offers", "More"]);
  assert.deepEqual(tabsFor(session("owner", "pending")), []);
  // Everything else in the website's sidebar is under More.
  assert.deepEqual(MORE_ITEMS.map((i) => i.label), ["Plans", "Invoices", "Reminder SMS", "Agreement", "Profile"]);
});

test("phone numbers as typed or pasted", () => {
  assert.equal(toPhoneDigits("+91 98765 43210"), "9876543210");
  assert.equal(toPhoneDigits("09876543210"), "9876543210");
  assert.equal(isValidPhone("9876543210"), true);
  assert.equal(isValidPhone("5876543210"), false);
  assert.equal(sanitizePhoneInput("98a76-54 32+10"), "9876-54 32+10");
});

test("KYC formats; Aadhaar is format-only (no check digit)", () => {
  assert.equal(isValidPan("abcde1234f"), true);
  assert.equal(isValidPan("ABCDE12345"), false);
  assert.equal(isValidAadhaar("5990 0166 9211"), true);
  assert.equal(isValidAadhaar("123456789012"), false); // may not start with 0/1
  assert.equal(isValidGstin("29ABCDE1234F1Z5"), true);
  assert.equal(isValidPincode("560001"), true);
  assert.equal(isValidPincode("060001"), false);
});

test("coupon codes: typed, scanned, shown", () => {
  assert.equal(cleanCode("km4t7-qxh2p"), "KM4T7QXH2P");
  assert.equal(isCompleteCode("KM4T7QXH2P"), true);
  assert.equal(isCompleteCode("KM4T7QXH2O"), false); // O is not in the alphabet
  assert.equal(displayCode("KM4T7QXH2P"), "KM4T7-QXH2P");
  assert.equal(codeFromQr("KM4T7QXH2P"), "KM4T7QXH2P");
  assert.equal(codeFromQr("https://example.com/KM4T7QXH2P"), null);
});

test("money and plan headings", () => {
  assert.equal(formatPaise(590000), "₹5,900");
  assert.equal(formatPaise(354), "₹3.54");
  assert.equal(formatRupees(931.5), "₹931.50");
  assert.equal(planHeading([{ name: "Basic" }, { name: "Plus" }], null), "Basic + Plus plans");
  assert.equal(planHeading([], { plan: { name: "Basic" } }), "Basic plan");
});

test("error messages a shopkeeper can read", () => {
  assert.equal(errorMessage(new Error("Network Error")), "Something went wrong. Please try again.");
  assert.equal(errorMessage({ code: "INVALID_OTP", status: 400 }), "That code is not right. Check the SMS and try again.");
  assert.equal(errorMessage({ status: 503, message: "x" }), "The server is having trouble right now. Please try again.");
  assert.equal(fieldError({ details: { fieldErrors: { phone: ["Bad"] } } }, "phone"), "Bad");
});

test("onboarding rules", () => {
  const e = validateBusiness({ businessName: "G", categoryId: "", line1: "", city: "", state: "", pincode: "1", businessPhone: "1", establishedOn: "", lat: "12", lng: "" });
  assert.deepEqual(Object.keys(e).sort(), ["businessName", "businessPhone", "categoryId", "city", "establishedOn", "line1", "location", "pincode", "state"]);
  assert.deepEqual(validateOwner({ name: "Asha", dateOfBirth: "1990-01-01", phone: "9876543210", pan: "", aadhaar: "" }, { panMasked: "XXXXX1234X", aadhaarMasked: "XXXX9211" }), {});
  const team = validateTeam([{ name: "Ravi", phone: "9876543210", role: "employee" }, { name: "Raj", phone: "9876543211", role: "employee" }], "9876543211");
  assert.equal(team[1].phone, "That's the owner's number");
  // Phone uploads: { uri, name, type, size }.
  assert.equal(fileError({ type: "image/heic", size: 10 }), "Only JPEG, PNG, WebP or PDF files");
  assert.equal(fileError({ type: "image/jpeg", size: 6 * 1024 * 1024 }), "The file is larger than 5 MB");
  assert.equal(fileError({ type: "application/pdf", size: 1000 }), "");
  assert.deepEqual(requiredDocuments({ business: { gstNumber: "29ABCDE1234F1Z5" } }), ["pan_card", "aadhaar_card", "gst_certificate"]);
  assert.equal(resumeStep(["owner"], 3), 1); // never past the first incomplete step
  assert.equal(resumeStep([], 2), 2);
});

test("offers: validity is fixed at 30 days and not sent", () => {
  assert.equal(COUPON_VALIDITY_DAYS, 30);
  assert.deepEqual(validateOffer({ title: "ab", terms: "" }), { title: "Give the offer a short title" });
  assert.deepEqual(offerBody({ title: " 20% off ", terms: " Weekdays " }), { title: "20% off", terms: "Weekdays", targetGender: "all", ageMin: null, ageMax: null });
  assert.deepEqual(offerBody({ title: "Ladies", terms: "", targetGender: "female", ageMin: "18", ageMax: "35" }), { title: "Ladies", terms: "", targetGender: "female", ageMin: 18, ageMax: 35 });
  assert.deepEqual(validateOffer({ title: "Ladies", terms: "", ageMin: "40", ageMax: "20" }), { ageMax: "Must be at least the minimum age" });
  assert.equal(audienceLabel({ targetGender: "female", ageMin: 18, ageMax: 35 }), "Women · 18–35");
  assert.equal(audienceLabel({ targetGender: "all", ageMin: null, ageMax: null }), "Everyone · any age");
});

test("report filters leave blanks out", () => {
  assert.deepEqual(reportQuery({ from: "2026-11-01", to: "", status: "redeemed" }), { from: "2026-11-01", status: "redeemed" });
});

test("redeem outcomes", () => {
  assert.equal(outcomeFor({ code: "COUPON_NOT_FOUND" }).title, "Code not found");
  assert.equal(outcomeFor({ code: "PHONE_MISMATCH" }).title, "Phone number doesn't match");
  assert.equal(outcomeFor(null, { status: "expired", expiresAt: "2026-11-01T00:00:00Z" }).title, "Expired");
  assert.equal(outcomeFor({ code: "COUPON_ALREADY_REDEEMED", details: { redeemedByName: "Ravi", redeemedAt: "2026-11-10T06:30:00Z" } }).text.includes("by Ravi"), true);
});

test("API base: trailing slash dropped", () => {
  assert.equal(normaliseApiBase("https://api.example.com/"), "https://api.example.com");
});

test("managers never see Plans or the Agreement; owners do", async () => {
  const { moreItemsFor, canOpenScreen } = await import("../src/lib/access.js");
  const owner = { user: { role: "owner" }, seller: { status: "active" } };
  const manager = { user: { role: "manager" }, seller: { status: "active" } };
  assert.deepEqual(moreItemsFor(owner).map((i) => i.screen), ["Plans", "Invoices", "Reminders", "Agreement", "Profile"]);
  assert.deepEqual(moreItemsFor(manager).map((i) => i.screen), ["Reminders", "Profile"]);
  assert.equal(canOpenScreen(manager, "Plans"), false);
  assert.equal(canOpenScreen(manager, "Invoices"), false);
  assert.equal(canOpenScreen(manager, "Agreement"), false);
  assert.equal(canOpenScreen(owner, "Plans"), true);
  assert.equal(canOpenScreen(manager, "Reminders"), true);
});
