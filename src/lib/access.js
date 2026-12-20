// Who may open which screen — the website's rules (yulo_seller/src/routes/access.js). The server
// enforces every rule again on every call; this only decides what the app shows.
//
//   seller not approved (pending / rejected)  → status, onboarding and the agreement
//   seller suspended                          → the status screen only
//   approved, employee                        → Redeem Coupon and their own account only
//   approved, owner                           → everything
//   approved, manager                         → everything except Plans, Invoices and Agreement

/** 'anonymous' | 'unapproved' | 'suspended' | 'employee' | 'full' */
export function accessLevel(session) {
  if (!session?.user || !session?.seller) return "anonymous";
  const status = session.seller.status;
  if (status === "suspended") return "suspended";
  if (status !== "active") return "unapproved"; // pending, rejected
  return session.user.role === "employee" ? "employee" : "full";
}

// Bottom tabs per access level. Owners and managers reach Plans, Invoices, Reminder SMS, Agreement and
// Profile from "More" (the website's sidebar has eight entries — too many for a phone's tab bar).
const TABS = {
  full: ["Dashboard", "Redeem", "Reports", "Offers", "More"],
  employee: ["Redeem", "Account"],
};
export const tabsFor = (session) => TABS[accessLevel(session)] ?? [];

export const MORE_ITEMS = [
  { screen: "Plans", label: "Plans", hint: "Coupon stock and buying a plan" },
  { screen: "Invoices", label: "Invoices", hint: "Tax invoices for what you bought" },
  { screen: "Reminders", label: "Reminder SMS", hint: "Credits and who was reminded" },
  { screen: "Agreement", label: "Agreement", hint: "The partner agreement" },
  { screen: "Profile", label: "Profile", hint: "Business details, password and team" },
];

// The owner's alone: what the business pays and the agreement it signed.
const OWNER_ONLY = new Set(["Plans", "Invoices", "Agreement"]);

/** The "More" list for this session — a manager doesn't see Plans or Agreement. */
export const moreItemsFor = (session) =>
  session?.user?.role === "manager" ? MORE_ITEMS.filter((i) => !OWNER_ONLY.has(i.screen)) : MORE_ITEMS;

/** Whether this session may open a stack screen (the navigator only registers what it may). */
export const canOpenScreen = (session, screen) => !(OWNER_ONLY.has(screen) && session?.user?.role === "manager");

export const ROLE_LABELS = { owner: "Owner", manager: "Manager", employee: "Employee" };
export const roleBadge = (role) =>
  role === "owner" ? "danger" : role === "manager" ? "info" : "muted";
