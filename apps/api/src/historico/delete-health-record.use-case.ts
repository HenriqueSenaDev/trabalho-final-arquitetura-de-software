import { NotFoundError } from '../infra/errors';
import { CancelReminderUseCase } from '../lembretes/cancel-reminder.use-case';
import { AttachmentStorage } from './attachment-storage';
import { HealthRecordRepository } from './health-record.repository';

/** Exclui o registro, os arquivos dos anexos e cancela o aviso pendente. */
export class DeleteHealthRecordUseCase {
  constructor(
    private readonly records: HealthRecordRepository,
    private readonly storage: AttachmentStorage,
    private readonly cancelReminder: CancelReminderUseCase,
  ) {}

  async execute(input: { holderId: string; id: string }, now = new Date()): Promise<void> {
    const record = await this.records.findByHolderAndId(input.holderId, input.id);
    if (!record) throw new NotFoundError('Registro');

    await this.records.delete(record);
    const keys = record.attachments.map((attachment) => attachment.storageKey);
    if (keys.length > 0) {
      await this.storage.remove(keys);
    }
    await this.cancelReminder.execute({ holderId: input.holderId, originId: input.id }, now);
  }
}
