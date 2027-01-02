export type Mode =
  "LISTING" | "CREATE" | "UPDATE" | "ADD" | "BATCH" | "RECONCILE";
export type Values = Record<string, string>;
export type Mapping = Record<string, number>;
export interface Line {
  cells: string[];
  sourceRow?: number;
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
  phase?: string;
  failureField?: string;
  failedRows: number;
  skippedRows: number;
  checkedRows: number;
  issues?: {
    rowNumber: number;
    field: string;
    errorMessage: string;
    invalidValue?: string;
    expected: string;
    resolutionStatus: string;
  }[];
  progress: number;
}
export interface Preview extends Review {
  fields: string[];
  revision: number;
}
