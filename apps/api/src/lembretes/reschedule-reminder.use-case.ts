import { NotFoundError } from '../infra/errors';
import { ReminderProps } from './reminder';
import { findReminder, ReminderRef } from './reminder-ref';
import { ReminderRepository } from './reminder.repository';
import { ReminderWorkerGateway } from '../comunicacao-worker/reminder-worker.gateway';

/** Altera o instante do lembrete, incrementa a versão e comunica a atualização ao worker. */
export class RescheduleReminderUseCase {
  constructor(
    private readonly reminders: ReminderRepository,
    private readonly worker: ReminderWorkerGateway,
  ) {}

  async execute(input: ReminderRef & { startsAt: Date }, now = new Date()): Promise<ReminderProps> {
    const reminder = await findReminder(this.reminders, input);
    if (!reminder) throw new NotFoundError('Lembrete');
    reminder.reschedule(input.startsAt, now);
    await this.reminders.save(reminder);
    await this.worker.publish(reminder.toEvent('RESCHEDULED'));
    return reminder.toProps();
  }
}
