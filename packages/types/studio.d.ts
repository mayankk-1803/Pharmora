export type Block = "medicines" | "amenities" | "credentials" | "visit";
export type Slot = "logo" | "heroImage" | Gallery;
export type Gallery = "gallery1" | "gallery2" | "gallery3" | "gallery4";
export interface Story {
  id: string;
  title: string;
  titleHi: string;
  body: string;
  bodyHi: string;
  right: boolean;
  enabled: boolean;
  image?: Gallery;
}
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
  gallery1?: string;
  gallery2?: string;
  gallery3?: string;
  gallery4?: string;
  aboutTitle?: string;
  aboutTitleHi?: string;
  subtitle?: string;
  subtitleHi?: string;
  stories?: Story[];
  primaryPhoto?: Gallery | "heroImage";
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
