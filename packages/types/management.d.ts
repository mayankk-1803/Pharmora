export type Kind = "licences" | "pharmacists";
export type Hours = {
  day: string;
  mode: "OPEN" | "CLOSED" | "ALL_DAY";
  intervals: { opens: string; closes: string }[];
};
export type Completion = {
  completed: number;
  total: number;
  percentage: number;
  missing: string[];
  complete: boolean;
};
export type FileInfo = {
  id: string;
  slot: string;
  mime: string;
  filename: string;
  bytes: number;
};
export type Summary = {
  licences: {
    active?: number;
    total: number;
    soon: number;
    passed: number;
    unknown: number;
  };
  pharmacists: {
    total: number;
    active: number;
    primary: string | null;
    review: number;
  };
};
export interface Business {
  whatsappContact?: { enabled: boolean; useBusiness: boolean; version: number };
  fields: Record<string, string>;
  openingHours: Hours[];
  timezone: string;
  version: number;
  createdAt: string;
  status: string;
  pharmacyType: string;
  completion: Completion;
  files: FileInfo[];
}
export interface Entry {
  id: string;
  version: number;
  fields: Record<string, string>;
  indicator: string;
  primary: boolean;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
  files: FileInfo[];
}
export type PageResult = {
  items: Entry[];
  total: number;
  page: number;
  limit: number;
};
