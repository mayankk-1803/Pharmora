import { useCopy, useIndia } from "@/i18n/copy";
import DocumentPage from "../landing/document";
export const metadata = {
  title: "Privacy draft | Pharmora",
  alternates: { canonical: "/privacy" },
};
export default function Page() {
  const ui = useCopy(),
    { hindi } = useIndia();

  return (
    <DocumentPage
      title={ui("Privacy")}
      items={[
        [
          "Account details",
          "Registration collects a name, email and password, plus an optional phone number. The service stores a password hash. Email verification and password recovery use expiring single-use links. With EmailJS enabled, the provider receives your name, email, link and expiry for delivery.",
        ],
        [
          "Cookies and sessions",
          "HTTP-only access and refresh cookies keep you signed in. Session records support revocation and may include browser information. Security events are logged and request limits help prevent abuse. Your display theme can be stored in the browser.",
        ],
        [
          "Pharmacy information",
          "Onboarding saves drafts and business details including contact information, address and hours in MongoDB Atlas. Completing setup creates private records and an unpublished site. The landing page sample uses fictional data.",
        ],
        [
          hindi ? "सार्वजनिक वेबसाइट के आँकड़े" : "Public website analytics",
          hindi
            ? "सहमति देने पर इस फ़ार्मेसी के लिए ब्राउज़र में 90 दिन की आईडी और टैब में 30 मिनट का सत्र रखा जाता है। विज़िट का अनुमान अलग से बनता है। पेज, डिवाइस, स्रोत, सार्वजनिक दवाओं से मेल, विवरण और संपर्क व शेयर के आँकड़े समूह में रखे जाते हैं। वेबसाइट पर आँकड़े बंद कर सकते हैं।"
            : "If you opt in, this pharmacy uses a random browser ID for up to 90 days and a tab session renewed for 30 minutes per page. Visitor estimates are separate from daily counts of pages, device categories, referral types, public medicine matches, detail views, contact clicks and shares. Choose Disable analytics on the pharmacy site to stop collection and remove the local ID. Aggregates expire under the configured retention period.",
        ],
        [
          hindi ? "दायरा" : "Scope",
          hindi
            ? "मालिक समीक्षा के बाद वेबसाइट प्रकाशित कर सकते हैं। खरीदारी उपलब्ध नहीं है।"
            : "Owners can publish reviewed websites. Purchases are unavailable. Data retention and formal privacy procedures need business review.",
        ],
      ]}
    />
  );
}
