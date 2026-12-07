import { randomUUID } from 'node:crypto';
import { AttachmentStorage, SignedUrl } from './attachment-storage';
import { HealthRecord } from './health-record';

export interface AttachmentMetadata {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

/** Chave dos envios de um titular: é por ela que FinalizeExamUseCase confere a posse. */
export function uploadPrefix(holderId: string): string {
  return `holders/${holderId}/uploads/`;
}

/** Emite a URL temporária para o aplicativo enviar o arquivo direto ao armazenamento. */
export class RequestAttachmentUploadUseCase {
  constructor(private readonly storage: AttachmentStorage) {}

  async execute(input: { holderId: string; metadata: AttachmentMetadata }): Promise<SignedUrl & { key: string }> {
    HealthRecord.checkAttachment(input.metadata);
    const safeName = input.metadata.fileName.replace(/[^\w.-]+/g, '_').slice(-80);
    const key = `${uploadPrefix(input.holderId)}${randomUUID()}-${safeName}`;
    const upload = await this.storage.createUploadUrl(key, input.metadata.mimeType);
    return { key, ...upload };
  }
}
