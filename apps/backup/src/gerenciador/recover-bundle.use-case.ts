import { createHash } from 'node:crypto';
import { BackupAttachmentStore } from './backup-attachment.store';
import { BackupBundleStore } from './backup-bundle.store';
import { BackupRecordsStore } from './backup-records.store';
import {
  BundleIntegrityError,
  BundleNotFoundError,
  countRecords,
  InvalidRequestError,
  isBundleId,
  isHolderId,
} from './bundle';

export interface RecoveredBundle {
  bundleId: string;
  restoredAt: Date;
  records: number;
  attachments: number;
}

/**
 * Recupera o bundle do titular e coordena a restauração dos registros e
 * anexos correspondentes. Confere a integridade de todos os anexos antes de
 * mexer em qualquer dado; restaura primeiro os anexos (idempotente) e depois
 * os registros (numa transação), para que nenhum registro aponte para um
 * arquivo ausente.
 */
export class RecoverBundleUseCase {
  constructor(
    private readonly records: BackupRecordsStore,
    private readonly attachments: BackupAttachmentStore,
    private readonly bundles: BackupBundleStore,
  ) {}

  async execute(input: { holderId: string; bundleId: string }, now = new Date()): Promise<RecoveredBundle> {
    if (!isHolderId(input.holderId) || !isBundleId(input.bundleId)) {
      throw new InvalidRequestError('Titular ou ponto de recuperação inválido.');
    }
    const bundle = await this.bundles.load(input.holderId, input.bundleId);
    if (!bundle || bundle.holderId !== input.holderId) {
      throw new BundleNotFoundError('Ponto de recuperação não encontrado.');
    }

    for (const attachment of bundle.attachments) {
      const hash = createHash('sha256').update(attachment.content).digest('hex');
      if (hash !== attachment.sha256) {
        throw new BundleIntegrityError(`Anexo ${attachment.storageKey} corrompido no bundle ${bundle.id}.`);
      }
    }

    for (const attachment of bundle.attachments) {
      await this.attachments.restore(attachment.storageKey, attachment.content);
    }
    await this.records.restore(bundle.holderId, bundle.records);

    return {
      bundleId: bundle.id,
      restoredAt: now,
      records: countRecords(bundle.records),
      attachments: bundle.attachments.length,
    };
  }
}
