import { NotFoundError } from '../infra/errors';
import { ReminderProps } from '../lembretes/reminder';
import { CancelReminderUseCase } from '../lembretes/cancel-reminder.use-case';
import { ListRemindersUseCase } from '../lembretes/list-reminders.use-case';
import { RescheduleReminderUseCase } from '../lembretes/reschedule-reminder.use-case';
import { ScheduleReminderUseCase } from '../lembretes/schedule-reminder.use-case';
import { HealthRecordView, ReviseHealthRecordCommand } from './health-record';
import { HealthRecordRepository } from './health-record.repository';
import { ConsultationReminderRequest, reminderInstant } from './reminder-request';

export interface UpdateHealthRecordInput extends ReviseHealthRecordCommand {
  holderId: string;
  id: string;
  /** Ausente: mantém o aviso (remarcar mantém a antecedência). `null`: cancela. Objeto: reagenda. */
  reminder?: ConsultationReminderRequest | null;
}

/**
 * Corrige ou remarca o registro e revisa o aviso pelo módulo Lembretes:
 * cada mudança no aviso vira uma versão nova, e o worker deixa de entregar
 * a anterior.
 */
export class UpdateHealthRecordUseCase {
  constructor(
    private readonly records: HealthRecordRepository,
    private readonly scheduleReminder: ScheduleReminderUseCase,
    private readonly rescheduleReminder: RescheduleReminderUseCase,
    private readonly cancelReminder: CancelReminderUseCase,
    private readonly listReminders: ListRemindersUseCase,
  ) {}

  async execute(
    input: UpdateHealthRecordInput,
    now = new Date(),
  ): Promise<{ record: HealthRecordView; reminder: ReminderProps | null }> {
    const { holderId, id, reminder: request, ...changes } = input;
    const record = await this.records.findByHolderAndId(holderId, id);
    if (!record) throw new NotFoundError('Registro');

    const before = record.occurredAt;
    record.revise(changes);
    const instant = request ? reminderInstant(record.occurredAt, request, now) : null;
    await this.records.update(record);

    const origin = { holderId, originId: id };
    let reminder: ReminderProps | null;
    if (request === null) {
      reminder = await this.cancelReminder.execute(origin, now);
    } else if (instant) {
      reminder = await this.scheduleReminder.execute(
        { ...origin, kind: 'CONSULTATION', title: record.title, startsAt: instant, frequency: 'SINGLE' },
        now,
      );
    } else {
      reminder = await this.keepAdvance(origin, before, record.occurredAt, now);
    }
    return { record: record.toView(), reminder };
  }

  /** Remarcação sem pedido de aviso: mantém a antecedência se ela ainda couber no futuro; senão cancela. */
  private async keepAdvance(
    origin: { holderId: string; originId: string },
    before: Date,
    after: Date,
    now: Date,
  ): Promise<ReminderProps | null> {
    const [current] = await this.listReminders.execute(origin);
    if (!current || current.status !== 'ACTIVE' || before.getTime() === after.getTime()) {
      return current ?? null;
    }
    const advance = before.getTime() - current.startsAt.getTime();
    const startsAt = new Date(after.getTime() - advance);
    return startsAt.getTime() > now.getTime() && after.getTime() > now.getTime()
      ? this.rescheduleReminder.execute({ ...origin, startsAt }, now)
      : this.cancelReminder.execute(origin, now);
  }
}
