import { useCopy } from "@/i18n/copy";
import DocumentPage from "../landing/document";
export const metadata = {
  title: "Privacy draft | Pharmora",
  alternates: { canonical: "/privacy" },
};
export default function Page() {
  const ui = useCopy();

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
          "Scope",
          "This release does not publish pharmacy websites, process purchases or evaluate regulatory compliance. Data retention and formal privacy procedures need business review.",
        ],
      ]}
    />
  );
}
