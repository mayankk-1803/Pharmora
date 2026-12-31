import {
  LayoutDashboard,
  Store,
  FileBadge,
  Stethoscope,
  Pill,
  ScanLine,
  Palette,
  Globe,
  QrCode,
  ShieldCheck,
  Bell,
  History,
  ChartColumn,
  Users,
  Settings,
} from "lucide-react";
export const sections = [
  {
    group: "Overview",
    path: "",
    label: "Dashboard",
    icon: LayoutDashboard,
    plan: "",
  },
  {
    group: "Pharmacy management",
    path: "inventory",
    label: "Medicines & Inventory",
    icon: Pill,
    plan: "Manage medicine availability. Add medicines and update stock information.",
  },
  {
    path: "imports",
    label: "Smart Import",
    icon: ScanLine,
    plan: "Prepare inventory updates. Import files and review extracted medicine details.",
  },
  {
    path: "licences",
    label: "Drug Licences",
    icon: FileBadge,
    plan: "Organize pharmacy licences. Record licence numbers and track renewal dates.",
  },
  {
    path: "pharmacists",
    label: "Pharmacists",
    icon: Stethoscope,
    plan: "Maintain pharmacist records. Add registration details and review credentials.",
  },
  {
    path: "profile",
    label: "Pharmacy Profile",
    icon: Store,
    plan: "Keep business details current. Edit contact information, address and opening hours.",
  },
  {
    group: "Website management",
    path: "publishing",
    label: "My Website",
    icon: Globe,
    plan: "Prepare your draft for visitors. Preview changes and manage publication.",
  },
  {
    path: "appearance",
    label: "Website Studio",
    icon: Palette,
    plan: "Personalize your website. Choose colours, typography and page layout.",
  },
  {
    path: "qr",
    label: "QR Code",
    icon: QrCode,
    plan: "Share your pharmacy address. Generate a QR code and export printable artwork.",
  },
  {
    group: "Business management",
    path: "analytics",
    label: "Analytics",
    icon: ChartColumn,
    plan: "Understand website usage. Review visits and compare activity over time.",
  },
  {
    path: "staff",
    label: "Staff Management",
    icon: Users,
    plan: "Coordinate workspace access. Invite staff and manage roles.",
  },
  {
    path: "compliance",
    label: "Pharmacy Readiness",
    icon: ShieldCheck,
    plan: "Review record completeness. Identify missing details and track follow-up tasks.",
  },
  {
    path: "notifications",
    label: "Notifications",
    icon: Bell,
    plan: "",
  },
  { path: "activity", label: "Activity history", icon: History, plan: "" },
  {
    group: "Preferences",
    path: "settings",
    label: "Settings",
    icon: Settings,
    plan: "Configure workspace preferences. Manage display options and language.",
  },
];
export function websiteState(status?: string, changed = false) {
  if (status === "PUBLISHED") return changed ? "Unpublished Changes" : "Live";
  if (status === "SUSPENDED") return "Suspended";
  return status === "UNPUBLISHED" ? "Unpublished" : "Not Published";
}
