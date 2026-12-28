export const days = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
export const initial = {
  name: "",
  description: "",
  pharmacyType: "RETAIL",
  addressLine1: "",
  addressLine2: "",
  locality: "",
  city: "",
  district: "",
  state: "Uttar Pradesh",
  pinCode: "",
  country: "India",
  businessEmail: "",
  businessPhone: "",
  alternatePhone: "",
  openingHours: days.map((day) => ({
    day,
    mode: "OPEN",
    opens: "09:00",
    closes: "21:00",
  })),
  slug: "",
};
export type Data = typeof initial;
export type Field = Exclude<keyof Data, "openingHours">;
export type Draft = {
  formData: Partial<Data>;
  version: number;
  currentStep: number;
};
export const steps = [
  "Pharmacy",
  "Location",
  "Contact",
  "Hours",
  "Website",
  "Review",
];
export const headings = [
  "Tell us about your pharmacy",
  "Where is your pharmacy?",
  "Business contact details",
  "Set your opening hours",
  "Choose your website address",
  "Review your pharmacy",
];
export const hints = [
  "Start with the name customers know you by.",
  "Enter the full address of your first location.",
  "These details are separate from your sign-in credentials.",
  "Use local time. A closing time before opening means the next day.",
  "Reserve an address for your future website. It stays unpublished.",
  "Check each section before creating your pharmacy.",
];
export const address = [
  "addressLine1",
  "addressLine2",
  "locality",
  "city",
  "district",
  "state",
  "pinCode",
  "country",
] as const;
export function errors(step: number, d: Data) {
  const issues: Record<string, string> = {};
  if (step === 1 && (d.name.trim().length < 2 || !/\p{L}/u.test(d.name)))
    issues.name = "Enter at least two characters including a letter.";
  if (step === 2) {
    for (const k of address)
      if (k !== "addressLine2" && !d[k].trim())
        issues[k] = "This field is required.";
    if (!/^[1-9]\d{5}$/.test(d.pinCode))
      issues.pinCode = "Enter a six-digit Indian PIN code.";
  }
  if (step === 3) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.businessEmail))
      issues.businessEmail = "Enter a valid business email.";
    for (const key of ["businessPhone", "alternatePhone"] as const)
      if (
        (key === "businessPhone" || d[key]) &&
        !/^(?:\+91)?[1-9]\d{9}$/.test(d[key])
      )
        issues[key] = "Enter ten digits, optionally prefixed with +91.";
  }
  if (step === 4)
    for (const h of d.openingHours)
      if (h.mode === "OPEN" && (!h.opens || !h.closes || h.opens === h.closes))
        issues[h.day] = "Choose distinct times or select 24 hours.";
  if (
    step === 5 &&
    (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.slug) || !/[a-z]/.test(d.slug))
  )
    issues.slug = "Use letters, numbers and single hyphens.";
  return issues;
}
export function hours(h: Data["openingHours"][number]) {
  return h.mode === "CLOSED"
    ? "Closed"
    : h.mode === "ALL_DAY"
      ? "24 hours"
      : h.opens + " – " + h.closes + (h.closes < h.opens ? " (+1 day)" : "");
}
