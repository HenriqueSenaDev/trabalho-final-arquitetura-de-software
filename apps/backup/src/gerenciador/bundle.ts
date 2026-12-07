/**
 * Bundle: cópia coerente dos dados de um titular num instante — registros
 * estruturados e o conteúdo dos anexos. As datas ficam em ISO-8601 para que o
 * bundle seja serializável sem perda.
 */
export interface AttachmentSnapshot {
  id: string;
  recordId: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export interface HealthRecordSnapshot {
  id: string;
  kind: 'CONSULTATION' | 'EXAM';
  title: string;
  occurredAt: string;
  createdAt: string;
  version: number;
  professional: string | null;
  location: string | null;
  notes: string | null;
  specialty: string | null;
  returnAt: string | null;
  attachments: AttachmentSnapshot[];
}

export interface TreatmentSnapshot {
  id: string;
  name: string;
  dosage: string | null;
  intervalMinutes: number;
  startsAt: string;
  endsAt: string | null;
  version: number;
  createdAt: string;
}

export interface IndicatorSnapshot {
  id: string;
  type: string;
  /** Decimal do banco como texto, para não perder precisão. */
  value: string;
  unit: string;
  measuredAt: string;
  createdAt: string;
}

/** Registros estruturados de um titular (o que BackupRecordsStore lê e restaura). */
export interface HolderRecords {
  healthRecords: HealthRecordSnapshot[];
  treatments: TreatmentSnapshot[];
  indicators: IndicatorSnapshot[];
}

export interface AttachmentContent {
  storageKey: string;
  sha256: string;
  content: Buffer;
}

export interface Bundle {
  id: string;
  holderId: string;
  createdAt: Date;
  records: HolderRecords;
  attachments: AttachmentContent[];
}

/** Id do bundle: o instante em que foi gerado (ex.: 20261206T221500123Z). */
export const BUNDLE_ID_PATTERN = /^\d{8}T\d{9}Z$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function bundleIdFor(at: Date): string {
  return at.toISOString().replace(/[-:.]/g, '');
}

export function isBundleId(value: string): boolean {
  return BUNDLE_ID_PATTERN.test(value);
}

export function isHolderId(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export function countRecords(records: HolderRecords): number {
  return records.healthRecords.length + records.treatments.length + records.indicators.length;
}

export class BundleNotFoundError extends Error {}

/** O conteúdo de um anexo não confere com o hash gravado no bundle. */
export class BundleIntegrityError extends Error {}

export class InvalidRequestError extends Error {}
