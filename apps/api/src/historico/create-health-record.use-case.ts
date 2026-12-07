import { ReminderProps } from '../lembretes/reminder';
import { ScheduleReminderUseCase } from '../lembretes/schedule-reminder.use-case';
import { HealthRecord, HealthRecordView } from './health-record';
import { HealthRecordRepository } from './health-record.repository';
import { ConsultationReminderRequest, reminderInstant } from './reminder-request';

export interface CreateHealthRecordInput {
  holderId: string;
  specialty: string;
  occurredAt: Date;
  returnAt?: Date | null;
  professional?: string | null;
  location?: string | null;
  notes?: string | null;
  reminder?: ConsultationReminderRequest | null;
}

/**
 * Valida e persiste uma consulta; quando há aviso, pede ao módulo Lembretes
 * o agendamento correspondente.
 */
export class CreateHealthRecordUseCase {
  constructor(
    private readonly records: HealthRecordRepository,
    private readonly scheduleReminder: ScheduleReminderUseCase,
  ) {}

  async execute(
    input: CreateHealthRecordInput,
    now = new Date(),
  ): Promise<{ record: HealthRecordView; reminder: ReminderProps | null }> {
    const record = HealthRecord.create({ kind: 'CONSULTATION', ...input }, now);
    const instant = input.reminder ? reminderInstant(input.occurredAt, input.reminder, now) : null;

    await this.records.create(record);
    const reminder = instant
      ? await this.scheduleReminder.execute(
          {
            holderId: input.holderId,
            originId: record.id,
            kind: 'CONSULTATION',
            title: record.title,
            startsAt: instant,
            frequency: 'SINGLE',
          },
          now,
        )
      : null;
    return { record: record.toView(), reminder };
  }
}
