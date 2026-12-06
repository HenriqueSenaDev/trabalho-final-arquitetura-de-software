import { DomainError } from '../infra/errors';
import { AttachmentStorage } from './attachment-storage';
import { HealthRecord, HealthRecordView } from './health-record';
import { HealthRecordRepository } from './health-record.repository';
import { uploadPrefix } from './request-attachment-upload.use-case';

export interface ExamInput {
  title: string;
  occurredAt: Date;
  professional?: string | null;
  location?: string | null;
  notes?: string | null;
}

/**
 * Registra o exame com os arquivos já enviados. Cada arquivo é conferido no
 * armazenamento antes de entrar no registro: posse (a chave é do titular),
 * tamanho e conteúdo (o tipo vem dos bytes, não do nome).
 */
export class FinalizeExamUseCase {
  constructor(
    private readonly storage: AttachmentStorage,
    private readonly records: HealthRecordRepository,
  ) {}

  async execute(
    input: { holderId: string; exam: ExamInput; keys: { key: string; fileName: string }[] },
    now = new Date(),
  ): Promise<HealthRecordView> {
    const record = HealthRecord.create({ kind: 'EXAM', holderId: input.holderId, ...input.exam }, now);
    for (const { key, fileName } of input.keys) {
      if (!key.startsWith(uploadPrefix(input.holderId))) {
        throw new DomainError('Anexo não encontrado.');
      }
      const object = await this.storage.inspect(key);
      if (!object || !object.mimeType) {
        throw new DomainError(`O arquivo ${fileName} não foi enviado ou não é PDF, JPEG ou PNG.`);
      }
      record.attach({ storageKey: key, fileName, mimeType: object.mimeType, sizeBytes: object.sizeBytes }, now);
    }
    await this.records.create(record);
    return record.toView();
  }
}
