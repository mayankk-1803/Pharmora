import { useCopy } from "@/i18n/copy";
import DocumentPage from "../landing/document";
export const metadata = {
  title: "Terms draft | Pharmora",
  alternates: { canonical: "/terms" },
};
export default function Page() {
  const ui = useCopy();

  return (
    <DocumentPage
      title={ui("Terms")}
      items={[
        [
          "Information only",
          "Pharmora helps pharmacy owners organize business details. No medicine orders, payments or deliveries are available. Sample availability is fictional and should never guide a purchase or treatment.",
        ],
        [
          "Account responsibility",
          "Register with an email you control, verify it and protect your password, verification and recovery links. Authentication uses session cookies. Revoke sessions you do not recognize.",
        ],
        [
          "Pharmacy details",
          "Only submit accurate information you are authorized to manage. Setup saves a draft and reserves a website address at completion. Publishing is planned.",
        ],
        [
          "Readiness tools",
          "Future internal compliance checklists will support record keeping only. They cannot guarantee compliance or provide government approval. Owners remain responsible for checking their obligations.",
        ],
      ]}
    />
  );
}
