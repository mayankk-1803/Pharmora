import type { Hours } from "./management";
import type { StockPage } from "./inventory";
export type SitePage =
  "home" | "medicines" | "licence" | "pharmacist" | "about" | "contact";
export interface WebMedicine {
  photo?: string;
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
  small?: string;
  intro?: string;
  holder?: string;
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
  audienceTicket?: string;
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
  medicineCount?: number;
  medicines?: StockPage<WebMedicine>;
  licenceImage?: string;
  medicineImage?: string;
  records?: StockPage<WebRecord>;
  professionals?: StockPage<WebRecord>;
  primary?: WebRecord;
  featuredPerson?: WebRecord;
  categories?: string[];
  forms?: string[];
}
export type DisplayChoice = {
  intro?: string;
  id: string;
  label: string;
  version: number;
  approved: boolean;
  holder?: boolean;
  photoState?: "published" | "awaiting" | "hidden";
  hasPhoto: boolean;
  asset?: string;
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
