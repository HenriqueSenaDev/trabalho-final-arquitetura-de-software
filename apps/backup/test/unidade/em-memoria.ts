import { BackupAttachmentStore } from '../../src/gerenciador/backup-attachment.store';
import { BackupBundleStore } from '../../src/gerenciador/backup-bundle.store';
import { BackupRecordsStore } from '../../src/gerenciador/backup-records.store';
import { Bundle, HolderRecords } from '../../src/gerenciador/bundle';

export const ANA = '11111111-1111-4111-8111-111111111111';
export const BRUNO = '22222222-2222-4222-8222-222222222222';

export function recordsWith(keys: string[]): HolderRecords {
  return {
    healthRecords: [
      {
        id: 'r1',
        kind: 'EXAM',
        title: 'Hemograma',
        occurredAt: '2026-11-01T10:00:00.000Z',
        createdAt: '2026-11-01T10:00:00.000Z',
        version: 1,
        professional: null,
        location: null,
        notes: null,
        specialty: null,
        returnAt: null,
        attachments: keys.map((storageKey, i) => ({
          id: `a${i}`,
          recordId: 'r1',
          storageKey,
          fileName: `${i}.pdf`,
          mimeType: 'application/pdf',
          sizeBytes: 3,
          createdAt: '2026-11-01T10:00:00.000Z',
        })),
      },
    ],
    treatments: [],
    indicators: [
      { id: 'i1', type: 'peso', value: '70.50', unit: 'kg', measuredAt: '2026-11-02T08:00:00.000Z', createdAt: '2026-11-02T08:00:00.000Z' },
    ],
  };
}

export class Records extends BackupRecordsStore {
  restored: { holderId: string; records: HolderRecords }[] = [];
  constructor(public data: Record<string, HolderRecords> = {}) {
    super();
  }
  async holders() {
    return Object.keys(this.data);
  }
  async read(holderId: string) {
    const records = this.data[holderId];
    if (!records) throw new Error('titular sem dados');
    return structuredClone(records);
  }
  async restore(holderId: string, records: HolderRecords) {
    this.restored.push({ holderId, records });
    this.data[holderId] = structuredClone(records);
  }
}

export class Attachments extends BackupAttachmentStore {
  restored: string[] = [];
  constructor(public objects = new Map<string, Buffer>()) {
    super();
  }
  async read(key: string) {
    return this.objects.get(key) ?? null;
  }
  async restore(key: string, content: Buffer) {
    this.restored.push(key);
    this.objects.set(key, content);
  }
}

export class Bundles extends BackupBundleStore {
  items: Bundle[] = [];
  async save(bundle: Bundle) {
    this.items.push(bundle);
  }
  async load(holderId: string, bundleId: string) {
    return this.items.find((b) => b.holderId === holderId && b.id === bundleId) ?? null;
  }
}
