// The offer form's rules — the website's (OffersPage.jsx), the server's (couponOffer.service.js).

export const OFFER_STATUS = {
  draft: ["Draft", "muted"],
  pending_review: ["In review", "warn"],
  approved: ["Live", "ok"],
  paused: ["Paused", "info"],
  rejected: ["Changes needed", "danger"],
};

export function validateOffer(f) {
  const e = {};
  const title = f.title.trim();
  if (title.length < 3) e.title = "Give the offer a short title";
  else if (title.length > 120) e.title = "At most 120 characters";
  if (f.terms.trim().length > 2000) e.terms = "At most 2,000 characters";
  const min = ageOrNull(f.ageMin);
  const max = ageOrNull(f.ageMax);
  const bad = (n) => n !== null && (!Number.isInteger(n) || n < 10 || n > 100);
  if (bad(min)) e.ageMin = "A whole number from 10 to 100";
  if (bad(max)) e.ageMax = "A whole number from 10 to 100";
  if (!e.ageMin && !e.ageMax && min !== null && max !== null && min > max) e.ageMax = "Must be at least the minimum age";
  return e;
}

const ageOrNull = (v) => (String(v ?? "").trim() === "" ? null : Number(v));

// Who an offer is for (targetGender, ageMin, ageMax). Customers only get offers they match; one
// whose gender or age isn't known only gets offers open to everyone.
export const AUDIENCES = [
  { value: "all", label: "Everyone" },
  { value: "female", label: "Women" },
  { value: "male", label: "Men" },
];

/** "Women · 18–35", "Everyone · any age", "Men · 25+", "Everyone · up to 40". */
export function audienceLabel(o) {
  const who = AUDIENCES.find((a) => a.value === (o.targetGender ?? "all"))?.label ?? "Everyone";
  const { ageMin: min, ageMax: max } = o;
  const ages = min != null && max != null ? `${min}–${max}` : min != null ? `${min}+` : max != null ? `up to ${max}` : "any age";
  return `${who} · ${ages}`;
}

// Every coupon is valid for a fixed 30 days (set by Yulo), so an offer has no validity of its own.
export const COUPON_VALIDITY_DAYS = 30;

export const offerBody = (f) => ({
  title: f.title.trim(),
  terms: f.terms.trim(),
  targetGender: f.targetGender ?? "all",
  ageMin: ageOrNull(f.ageMin),
  ageMax: ageOrNull(f.ageMax),
});
