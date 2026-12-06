import { HealthRecord } from './health-record';

/** Porta: persistência dos registros de saúde do titular. */
export abstract class HealthRecordRepository {
  abstract create(record: HealthRecord): Promise<void>;
  abstract findByHolderAndId(holderId: string, id: string): Promise<HealthRecord | null>;
  abstract findByHolderAndAttachmentId(holderId: string, attachmentId: string): Promise<HealthRecord | null>;
  abstract update(record: HealthRecord): Promise<void>;
  abstract delete(record: HealthRecord): Promise<void>;
}
