export type Hit = { key: string; value: string; confidence: number };
export type Suggestion = Hit & { field: string; reason: string };
type Translate = (en: string, hi: string) => string;
export const dueType = (hit: Hit) =>
  hit.key === "renewal" ? "RENEWAL" : "EXPIRY";
export function noteLabels(t: Translate) {
  const notesLabels: Record<string, string> = {
    establishment: t("Establishment", "प्रतिष्ठान"),
    premises: t("Premises", "परिसर"),
    validFrom: t("Valid from", "मान्य प्रारंभ"),
    pharmacist: t("Registered pharmacist", "पंजीकृत फार्मासिस्ट"),
    pharmacistRegistration: t(
      "Pharmacist registration number",
      "फार्मासिस्ट पंजीकरण संख्या",
    ),
  };
  return notesLabels;
}
export function mapCredential(
  hits: Hit[],
  current: Record<string, string>,
  manual: ReadonlySet<string>,
  t: Translate,
) {
  const patch: Record<string, string> = {},
    notesLabels = noteLabels(t);
  const note = (hit: Hit) => notesLabels[hit.key] + " – " + hit.value;
  const pending: Suggestion[] = [],
    notes: string[] = [];
  const canFill = (key: string) =>
    !manual.has(key) &&
    (!current[key] || (key === "validity" && current[key] === "UNKNOWN"));
  const multipleNumbers = hits.filter((h) => h.key === "number").length > 1;
  for (const hit of hits) {
    const isDate = ["due", "renewal"].includes(hit.key);
    const key = notesLabels[hit.key] ? "notes" : isDate ? "due" : hit.key;
    const field =
      isDate && !["EXPIRY", "RENEWAL"].includes(current.validity)
        ? "validity"
        : key;
    const conflict = hits.some(
      (other) =>
        other !== hit &&
        (other.key === hit.key ||
          (isDate && ["renewal", "due"].includes(other.key))),
    );
    const matches =
      key === "notes"
        ? current.notes?.split("\n").includes(note(hit))
        : current[key] === hit.value &&
          (!isDate || current.validity === dueType(hit));
    if (matches) continue;
    const reason = conflict
      ? t(
          "Several values were found. Choose the one on your document.",
          "कई मान मिले। दस्तावेज़ से सही मान चुनें।",
        )
      : multipleNumbers && ["category", "issued", "due"].includes(key)
        ? t(
            "Check which licence this belongs to.",
            "जाँचें कि यह किस लाइसेंस से जुड़ा है।",
          )
        : hit.confidence < 85
          ? t(
              "The scan was unclear. Compare with the original.",
              "स्कैन स्पष्ट नहीं है। मूल से मिलाएँ।",
            )
          : !canFill(key) ||
              (isDate &&
                !canFill("validity") &&
                current.validity !== dueType(hit))
            ? t(
                "Your existing entry was kept.",
                "आपका दर्ज विवरण सुरक्षित रखा गया।",
              )
            : "";
    if (reason) {
      pending.push({ ...hit, field, reason });
      continue;
    }
    if (key === "notes") {
      notes.push(note(hit));
      continue;
    }
    if (isDate && current.validity !== dueType(hit)) {
      patch.validity = dueType(hit);
    }
    patch[key] = hit.value;
  }
  if (notes.length) {
    patch.notes = notes.join("\n");
  }
  return { patch, pending };
}
