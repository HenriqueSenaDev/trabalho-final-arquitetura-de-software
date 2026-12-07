import { ReminderProps } from './reminder';
import { findReminder, ReminderRef } from './reminder-ref';
import { ReminderRepository } from './reminder.repository';
import { ReminderWorkerGateway } from '../comunicacao-worker/reminder-worker.gateway';

/**
 * Cancela o lembrete, invalida a versão anterior e informa o cancelamento ao
 * worker. Pela origem, cancelar quando não há lembrete ativo não é erro: a
 * consulta ou o tratamento só não tinham aviso.
 */
export class CancelReminderUseCase {
  constructor(
    private readonly reminders: ReminderRepository,
    private readonly worker: ReminderWorkerGateway,
  ) {}

  async execute(input: ReminderRef, now = new Date()): Promise<ReminderProps | null> {
    const reminder = await findReminder(this.reminders, input);
    if (!reminder || (!reminder.isActive && 'originId' in input)) {
      return reminder?.toProps() ?? null;
    }
    reminder.cancel(now);
    await this.reminders.save(reminder);
    await this.worker.publish(reminder.toEvent('CANCELLED'));
    return reminder.toProps();
  }
}
