import { NotFoundError } from '../infra/errors';
import { AttachmentStorage, SignedUrl } from './attachment-storage';
import { HealthRecordRepository } from './health-record.repository';

/** Gera a URL temporária de leitura de um anexo, depois de conferir que ele é do titular. */
export class OpenAttachmentUseCase {
  constructor(
    private readonly records: HealthRecordRepository,
    private readonly storage: AttachmentStorage,
  ) {}

  async execute(input: { holderId: string; attachmentId: string }): Promise<SignedUrl> {
    const record = await this.records.findByHolderAndAttachmentId(input.holderId, input.attachmentId);
    const attachment = record?.attachments.find((item) => item.id === input.attachmentId);
    if (!attachment) throw new NotFoundError('Anexo');
    return this.storage.createDownloadUrl(attachment.storageKey);
  }
}
