export interface QrSettings {
  foreground: string;
  background: string;
  size: number;
  template: "clinical" | "minimal" | "branded";
  layout: "centered" | "split";
  logo: "top" | "bottom";
  language: "en" | "hi";
  border: "none" | "line" | "double";
  heading: "bold" | "regular";
}
export interface QrStudio {
  name: string;
  url: string;
  status: string;
  eligible: boolean;
  logo?: string;
  primary?: string;
  revision: number;
  settings: QrSettings;
  stamp: string;
}
export interface QrPreview {
  qr: string;
  poster: string;
}
