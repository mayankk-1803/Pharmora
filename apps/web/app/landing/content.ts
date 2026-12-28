import {
  Globe2,
  ClipboardCheck,
  Languages,
  Smartphone,
  QrCode,
  FileSpreadsheet,
  Palette,
  Hospital,
  Store,
  MapPin,
  Search,
  PanelTop,
  RefreshCw,
  Layers,
} from "lucide-react";
export const benefits = [
  [
    Globe2,
    "A professional presence",
    "Reserve a web address that carries your pharmacy’s name.",
  ],
  [
    MapPin,
    "Easier to find",
    "Give visitors one place to check your location and hours once publishing opens.",
  ],
  [
    Layers,
    "One business profile",
    "Keep your address, hours and contact details together.",
  ],
  [
    Search,
    "Clearer availability",
    "Planned stock displays will help people check availability before travelling.",
  ],
  [
    RefreshCw,
    "Simpler updates",
    "Update your draft as you go. Editing published information is planned.",
  ],
  [
    ClipboardCheck,
    "Internal readiness",
    "Planned reminders will help your team follow up on missing records.",
  ],
] as const;
export const features = [
  [
    PanelTop,
    "Your own pharmacy website",
    "Reserve an address on pharmora.in during setup. Your site stays in draft until publishing becomes available.",
  ],
  [
    FileSpreadsheet,
    "Stock sheet imports",
    "Bring in Excel and CSV files or use OCR to read a scanned stock sheet.",
  ],
  [
    ClipboardCheck,
    "Compliance readiness",
    "Configure internal checklists and stock reminders. These tools cannot certify government compliance.",
  ],
  [
    Palette,
    "Website builder",
    "Personalize your site with logos, fonts, colors and layouts.",
  ],
  [
    Languages,
    "English and Hindi",
    "Let visitors read in their preferred language.",
  ],
  [
    QrCode,
    "Printable QR codes",
    "Link visitors at your counter directly to your published page.",
  ],
  [
    Smartphone,
    "Mobile dashboard",
    "Manage updates from your phone through an installable web app.",
  ],
] as const;
export const questions = [
  [
    "What is Pharmora?",
    "Pharmora helps retail and hospital pharmacies organize business information. Owners can register, set up their pharmacy and reserve a website address today.",
  ],
  [
    "Can customers purchase medicines through Pharmora?",
    "No. Pharmora is an information platform. It does not accept orders, handle payments or arrange deliveries.",
  ],
  [
    "Do customers need to register?",
    "No. Accounts are for pharmacy teams. Planned public pages will be readable without an account.",
  ],
  [
    "How does a pharmacy receive its website?",
    "During setup you choose a unique address on pharmora.in. Completing setup creates a private draft. Public publishing is planned.",
  ],
  [
    "Can pharmacy owners customize their website?",
    "Each draft starts with Clinical Premium. Owner customization is planned. The colors in this demonstration affect only the sample.",
  ],
  [
    "Will Pharmora support Hindi?",
    "English and Hindi options are planned for pharmacy websites.",
  ],
  [
    "How will medicine availability be updated?",
    "Planned import tools will let pharmacy teams update their inventory. Visitors will see a timestamp and should confirm current availability with the pharmacy.",
  ],
  [
    "Does a compliance readiness score represent government certification?",
    "No. The proposed checklist is for internal review only. It cannot certify compliance or replace professional advice.",
  ],
  [
    "Is Pharmora suitable for hospital pharmacies?",
    "Yes. Select Hospital during onboarding. Hospital-specific records and additional pricing disclosures are planned.",
  ],
];
export const steps = [
  ["Create an account", "Register and verify your email address."],
  [
    "Set up your pharmacy",
    "Enter your business details, hours and preferred web address.",
  ],
  [
    "Add pharmacy information",
    "Add licence details, pharmacist records and inventory.",
  ],
  [
    "Publish your website",
    "Share your public page with a link or printed QR code.",
  ],
];
export const types = [
  [
    Store,
    "Retail pharmacies",
    "Business profile",
    "Public medicine availability",
    "Registered pharmacist details",
    "Dedicated public website",
  ],
  [
    Hospital,
    "Hospital pharmacies",
    "Hospital pharmacy profile",
    "Inventory visibility",
    "Structured pharmacy records",
    "Optional additional pricing disclosures",
  ],
] as const;
