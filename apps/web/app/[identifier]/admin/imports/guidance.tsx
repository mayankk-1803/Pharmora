import { useIndia, useCopy } from "@/i18n/copy";
import type { Mode } from "../../../../../../packages/types/imports";
export const modes: Record<Mode, string> = {
  LISTING: "Availability only",
  CREATE: "Create medicines & opening stock",
  UPDATE: "Update catalogue details",
  ADD: "Add to existing stock",
  BATCH: "Create batches",
  RECONCILE: "Correct stock quantity",
};
export function useGuide(mode: Mode) {
  const { hindi } = useIndia();
  const t = (en: string, hi: string) => (hindi ? hi : en);
  const stock = t(
    "Use whole quantities in base units or configured STRIP / BOX. Expiry must match an existing batch when provided.",
    "पूर्ण संख्या और मूल इकाई या निर्धारित STRIP / BOX दें। मौजूदा बैच की समाप्ति तिथि से मिलान करें।",
  );
  const prices = t(
    "Optional received (defaults to today), purchase, mrp, ptr and ptc in INR per base unit.",
    "वैकल्पिक received (आज की तारीख), purchase, mrp, ptr और ptc प्रति मूल इकाई रुपये में।",
  );
  const match = t(
    "Match a private active medicine by exact sku or unique name. Use number for tracked stock only.",
    "निजी सक्रिय दवा का सटीक sku या अनूठा name दें। ट्रैक किए स्टॉक के लिए ही बैच number दें।",
  );
  const description = {
    LISTING: t(
      "Create hidden listings without physical stock.",
      "बिना स्टॉक के निजी सूची बनाएँ।",
    ),
    CREATE: t(
      "Create private medicines and opening stock. Example: Paracetamol, 100 tablets.",
      "निजी दवा और शुरुआती स्टॉक बनाएँ। उदाहरण: पैरासिटामोल की 100 गोलियाँ।",
    ),
    UPDATE: t(
      "Change catalogue details without stock changes. Example: correct a category.",
      "स्टॉक बदले बिना विवरण सुधारें। उदाहरण: श्रेणी सुधारें।",
    ),
    ADD: t(
      "Increase existing stock. Example: 100 + 50 = 150 tablets.",
      "मौजूदा स्टॉक बढ़ाएँ। उदाहरण: 100 + 50 = 150 गोलियाँ।",
    ),
    BATCH: t(
      "Create a new batch on tracked inventory. Example: B002 with 200 tablets.",
      "ट्रैक की गई दवा का नया बैच बनाएँ। उदाहरण: B002 में 200 गोलियाँ।",
    ),
    RECONCILE: t(
      "Set a physical count. Example: 150 recorded, 140 counted → −10.",
      "भौतिक गिनती दर्ज करें। उदाहरण: दर्ज 150, वास्तविक 140 → −10।",
    ),
  }[mode];
  const rules = {
    LISTING: t(
      "Use the medicine template. Omit quantities, prices and batches. Confirm availability after saving.",
      "दवा टेम्पलेट भरें। मात्रा, मूल्य और बैच छोड़ें। सहेजने के बाद उपलब्धता की पुष्टि करें।",
    ),
    CREATE: t(
      "New name or brand, composition (or generic + strength), manufacturer, category, form, packaging and baseUnit required. Optional sku, quantity (default 0), unit, stripSize and boxSize. A batch number enables tracking and requires expiry.",
      "नया name या brand, composition (या generic + strength), manufacturer, category, form, packaging और baseUnit अनिवार्य। sku, quantity (डिफ़ॉल्ट 0), unit, stripSize और boxSize वैकल्पिक। बैच number देने पर ट्रैकिंग और expiry आवश्यक।",
    ),
    UPDATE: t(
      "Change category or packaging. Blank fields retain existing values. Identity, manufacturer, composition and pack sizes must match. Omit batches, prices and quantities.",
      "category या packaging बदलें। खाली फ़ील्ड पुराने मान रखते हैं। पहचान, निर्माता, संरचना और पैक आकार समान रखें। बैच, कीमत और मात्रा हटाएँ।",
    ),
    ADD: t(
      "Positive quantity required. Existing number required for tracked stock. Optional unit and expiry. No new prices.",
      "धनात्मक quantity दें। ट्रैक किए स्टॉक का मौजूदा number अनिवार्य। unit और expiry वैकल्पिक। नई कीमत नहीं।",
    ),
    BATCH: t(
      "Unique number and future expiry (YYYY-MM or YYYY-MM-DD). Optional quantity (default 0) and unit.",
      "नया number और भविष्य की expiry (YYYY-MM या YYYY-MM-DD) दें। quantity (डिफ़ॉल्ट 0) और unit वैकल्पिक।",
    ),
    RECONCILE: t(
      "Required quantity ≥ 0 and existing number if tracked. Optional unit and expiry. No unchanged counts or reductions below held stock.",
      "quantity ≥ 0 और ट्रैक हुए बैच का number दें। unit और expiry वैकल्पिक। अपरिवर्तित गिनती या आरक्षित स्टॉक से कम मान अस्वीकार्य हैं।",
    ),
  }[mode];
  return {
    description,
    rules: [
      mode !== "LISTING" && mode !== "CREATE" && match,
      rules,
      mode !== "LISTING" && mode !== "UPDATE" && stock,
      ["CREATE", "BATCH"].includes(mode) && prices,
      t(
        "Duplicate targets fail validation. Review every row before applying.",
        "दोहराए गए लक्ष्य अस्वीकार्य हैं। लागू करने से पहले हर पंक्ति जाँचें।",
      ),
    ]
      .filter(Boolean)
      .join(" "),
  };
}
export function ModeGuide({ mode }: { mode: Mode }) {
  const { description, rules } = useGuide(mode);
  const ui = useCopy();
  return (
    <div
      aria-live="polite"
      className="rounded-xl bg-muted p-4 text-sm grid gap-2"
    >
      <strong>{ui(modes[mode])}</strong>
      <p>{description}</p>
      <p>{rules}</p>
    </div>
  );
}
