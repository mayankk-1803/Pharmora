import type { FileInfo } from "./management";
export type StockSummary = {
  available: true;
  count: number;
  reportedUnavailable?: number;
  reportedAvailable?: number;
  staleListings?: number;
  inStock: number;
  low: number;
  out: number;
  soon: number;
  expired: number;
  lastUpdate: string | null;
};
export type StockPage<T> = {
  items: T[];
  page: number;
  limit: number;
  total: number;
};
type RecordInfo = {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};
export type Medicine = RecordInfo & {
  archivedAt: string | null;
  name: string;
  brand?: string;
  generic: string;
  composition: string;
  manufacturer: string;
  marketer: string;
  category: string;
  form: string;
  packaging: string;
  baseUnit: string;
  stripSize: number | null;
  boxSize: number | null;
  content: string;
  barcode: string;
  productId: string;
  sku: string;
  classification: string;
  description: string;
  linked: boolean;
  activeInventoryId?: string;
  files?: FileInfo[];
};
type Balance = RecordInfo & {
  onHand: number;
  available: number;
  damaged: number;
  quarantined: number;
  purchase: number | null;
  ptr?: number | null;
  ptc?: number | null;
  mrp: number | null;
};
export type InventoryItem = Balance & {
  medicine: Medicine;
  archivedAt: string | null;
  visible: boolean;
  threshold: number;
  availabilityOnly?: boolean;
  confirmedAt?: string;
  listedAvailable?: boolean;
  tracked: boolean;
  location: string;
  hospital: number | null;
  warningDays: number;
  lastStockUpdatedAt?: string;
  status:
    | "REPORTED_AVAILABLE"
    | "REPORTED_UNAVAILABLE"
    | "NOT_RECENTLY_CONFIRMED"
    | "UNAVAILABLE"
    | "LOW_STOCK"
    | "OUT_OF_STOCK"
    | "IN_STOCK";
  soon: number;
  expired: number;
  fefo?: string;
};
export type StockBatch = Balance & {
  number: string;
  manufactured: string;
  received: string;
  expiry: string;
  supplier: string;
  status: "EMPTY" | "EXPIRED" | "SOON" | "ACTIVE";
};
export type Movement = {
  id: string;
  inventoryId: string;
  medicineId: string;
  actorId: string;
  batchId?: string;
  batchNumber?: string;
  batchBefore?: number;
  batchAfter?: number;
  batchDamagedBefore?: number;
  batchDamagedAfter?: number;
  batchQuarantinedBefore?: number;
  batchQuarantinedAfter?: number;
  idempotencyKey: string;
  stripSize?: number | null;
  boxSize?: number | null;
  type: string;
  quantity: number;
  entered: number;
  unit: string;
  factor: number;
  baseUnit: string;
  medicineName: string;
  previousDamaged: number;
  previousQuarantined: number;
  previous: number;
  resulting: number;
  damaged: number;
  quarantined: number;
  reason: string;
  createdAt: string;
};
