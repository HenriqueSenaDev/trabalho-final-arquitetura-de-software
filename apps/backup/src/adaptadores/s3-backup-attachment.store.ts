import { BackupAttachmentStore } from '../gerenciador/backup-attachment.store';
import { S3Bucket } from './s3-client';

/** Leitura e restauração dos anexos no bucket operacional (o mesmo da Core API). */
export class S3BackupAttachmentStore extends BackupAttachmentStore {
  constructor(private readonly bucket: S3Bucket) {
    super();
  }

  read(storageKey: string): Promise<Buffer | null> {
    return this.bucket.get(storageKey);
  }

  restore(storageKey: string, content: Buffer): Promise<void> {
    return this.bucket.put(storageKey, content);
  }
}
