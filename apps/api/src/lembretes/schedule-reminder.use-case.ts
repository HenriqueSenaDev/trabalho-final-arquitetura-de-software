import { ReminderWorkerGateway } from '../comunicacao-worker/reminder-worker.gateway';
import { Reminder, ReminderProps, ScheduleReminderInput } from './reminder';
import { ReminderRepository } from './reminder.repository';

/**
 * Valida a solicitação, grava a versão do lembrete e comunica a alteração ao
 * worker. Um lembrete com origem é único por origem: agendar de novo para a
 * mesma consulta ou tratamento reconfigura o existente numa versão nova.
 */
export class ScheduleReminderUseCase {
  constructor(
    private readonly reminders: ReminderRepository,
    private readonly worker: ReminderWorkerGateway,
  ) {}

  async execute(input: ScheduleReminderInput, now = new Date()): Promise<ReminderProps> {
    const existing = input.originId
      ? await this.reminders.findByOrigin(input.holderId, input.originId)
      : null;
    const reminder = existing ?? Reminder.schedule(input, now);
    if (existing) {
      existing.reconfigure(input, now);
    }
    await this.reminders.save(reminder);
    await this.worker.publish(reminder.toEvent('SCHEDULED'));
    return reminder.toProps();
  }
}
