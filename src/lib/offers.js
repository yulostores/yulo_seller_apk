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
  return e;
}

// Every coupon is valid for a fixed 30 days (set by Yulo), so an offer has no validity of its own.
export const COUPON_VALIDITY_DAYS = 30;

export const offerBody = (f) => ({ title: f.title.trim(), terms: f.terms.trim() });
