export type Block = "medicines" | "amenities" | "credentials" | "visit";
export type Slot = "logo" | "heroImage";
export interface Design {
  preset:
    | "CLINICAL_PREMIUM"
    | "HOSPITAL_PROFESSIONAL"
    | "MODERN_TEAL"
    | "WELLNESS_GREEN";
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  headingFont: string;
  bodyFont: string;
  headingSize: number;
  bodySize: number;
  header: "inline" | "stacked";
  alignment: "left" | "center" | "right";
  sticky: boolean;
  heading: string;
  headingHi?: string;
  descriptionHi?: string;
  footerNote?: string;
  footerNoteHi?: string;
  description: string;
  logo: string;
  heroImage: string;
  radius: number;
  spacing: number;
  layout: "wide" | "compact" | "reading";
  directory: "grid" | "list";
  order: Block[];
  showMedicines: boolean;
  showAmenities: boolean;
  footer: "split" | "center";
  footerBackground: string;
  footerText: string;
}
export type Images = Partial<Record<Slot, string>>;
export interface Draft {
  design: Design;
  revision: number;
  images: Images;
}
