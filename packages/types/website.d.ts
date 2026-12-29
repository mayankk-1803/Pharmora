import type { Hours } from "./management";
import type { StockPage } from "./inventory";
export type SitePage =
  "home" | "medicines" | "licence" | "pharmacist" | "about" | "contact";
export interface WebMedicine {
  name: string;
  generic: string;
  form: string;
  manufacturer: string;
  composition: string;
  category: string;
  packaging: string;
  content: string;
  baseUnit: string;
  stripSize: number | null;
  boxSize: number | null;
  status: string;
  lastUpdate: string | null;
}
export interface WebRecord {
  number: string;
  authority?: string;
  issued?: string;
  due?: string;
  validity: string;
  state?: string;
  category?: string;
  status?: string;
  name?: string;
  qualification?: string;
  designation?: string;
  primary?: boolean;
  photo?: string;
}
export interface PharmacySite {
  viewTicket?: string;
  name: string;
  publication?: import("./studio").Draft;
  slug: string;
  status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED";
  type: string;
  phone: string;
  email: string;
  address: string;
  hours: Hours[];
  logo?: string;
  whatsapp?: string;
  description?: string;
  descriptionHi?: string;
  year?: string;
  hospital?: string;
  department?: string;
  unitLocation?: string;
  services: string[];
  servicesHi?: string[];
  facilitiesHi?: string[];
  facilities: string[];
  theme: {
    primary: string;
    action: string;
    accent: string;
    background: string;
    text: string;
    radius: number;
  };
  medicines?: StockPage<WebMedicine>;
  records?: StockPage<WebRecord>;
  primary?: WebRecord;
  categories?: string[];
  forms?: string[];
}
export type DisplayChoice = {
  id: string;
  label: string;
  version: number;
  approved: boolean;
  hasPhoto: boolean;
  photo: boolean;
  mediaRevision: number;
};
export type DisplaySettings = {
  services: string[];
  servicesHi?: string[];
  facilitiesHi?: string[];
  facilities: string[];
  version: number;
  profileVersion: number;
  about: boolean;
  whatsapp: boolean;
  hasWhatsapp: boolean;
  logo: boolean;
  hasLogo: boolean;
  mediaRevision: number;
};
