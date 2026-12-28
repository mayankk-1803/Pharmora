export type Mode = "CREATE" | "UPDATE" | "ADD" | "BATCH" | "RECONCILE";
export type Values = Record<string, string>;
export type Mapping = Record<string, number>;
export interface Line {
  cells: string[];
  confidence?: number;
}
export interface ReviewRow extends Line {
  values: Values;
  error?: string;
  field?: string;
  proposal?: string;
  snapshot?: string;
  skip?: boolean;
}
export interface Review {
  headers: string[];
  mapping: Mapping;
  rows: ReviewRow[];
}
export interface ImportJob {
  id: string;
  fileType: string;
  importMode: Mode;
  status: string;
  revision: number;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  processedRows: number;
  applied: number;
  createdAt: string;
  failure?: string;
  progress: number;
}
export interface Preview extends Review {
  fields: string[];
  revision: number;
}
