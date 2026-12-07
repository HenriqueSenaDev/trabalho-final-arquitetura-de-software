import { createHash } from 'node:crypto';
import { BackupAttachmentStore } from './backup-attachment.store';
import { BackupBundleStore } from './backup-bundle.store';
import { BackupRecordsStore } from './backup-records.store';
import { AttachmentContent, bundleIdFor, countRecords } from './bundle';

export interface CreatedBundle {
  holderId: string;
  bundleId: string;
  records: number;
  attachments: number;
  /** Anexos referenciados nos registros cujo objeto não foi encontrado. */
  missingAttachments: string[];
}

/**
 * Lê registros e anexos do titular, reúne uma cópia coerente e salva o
 * bundle (o BackupBundleStore cifra) no repositório de backup.
 */
export class CreateBundleUseCase {
  constructor(
    private readonly records: BackupRecordsStore,
    private readonly attachments: BackupAttachmentStore,
    private readonly bundles: BackupBundleStore,
  ) {}

  async execute(holderId: string, now = new Date()): Promise<CreatedBundle> {
    const records = await this.records.read(holderId);
    const keys = records.healthRecords.flatMap((record) => record.attachments.map((a) => a.storageKey));

    const contents: AttachmentContent[] = [];
    const missingAttachments: string[] = [];
    for (const storageKey of keys) {
      const content = await this.attachments.read(storageKey);
      if (!content) {
        missingAttachments.push(storageKey);
        continue;
      }
      contents.push({ storageKey, content, sha256: createHash('sha256').update(content).digest('hex') });
    }

    const bundleId = bundleIdFor(now);
    await this.bundles.save({ id: bundleId, holderId, createdAt: now, records, attachments: contents });
    return { holderId, bundleId, records: countRecords(records), attachments: contents.length, missingAttachments };
  }

  /** Geração periódica: um bundle por titular. A falha de um titular não impede os demais. */
  async executeForAll(now = new Date()): Promise<{ created: CreatedBundle[]; failed: { holderId: string; error: string }[] }> {
    const created: CreatedBundle[] = [];
    const failed: { holderId: string; error: string }[] = [];
    for (const holderId of await this.records.holders()) {
      try {
        created.push(await this.execute(holderId, now));
      } catch (error) {
        failed.push({ holderId, error: String(error) });
      }
    }
    return { created, failed };
  }
}
