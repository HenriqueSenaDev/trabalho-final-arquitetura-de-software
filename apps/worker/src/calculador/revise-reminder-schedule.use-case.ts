import { ReminderSchedule } from '../agendamento-generico/reminder-schedule';
import { ScheduledNotification } from '../disparador/scheduled-notification';
import { ScheduledNotificationRepository } from '../disparador/scheduled-notification.repository';
import { ReminderScheduleReader } from './reminder-schedule.reader';

export type RevisionResult = 'scheduled' | 'cancelled' | 'stale' | 'missing';

/**
 * Valida a versão do aviso e cria, atualiza ou cancela os agendamentos
 * futuros. O banco é a referência: o evento só diz qual lembrete mudou e em
 * que versão. Evento de versão antiga é descartado (já chegou um mais novo).
 */
export class ReviseReminderScheduleUseCase {
  constructor(
    private readonly reader: ReminderScheduleReader,
    private readonly notifications: ScheduledNotificationRepository,
  ) {}

  async execute(input: { reminderId: string; version: number }, now = new Date()): Promise<RevisionResult> {
    const config = await this.reader.current(input.reminderId);
    if (!config) {
      await this.notifications.cancelPending(input.reminderId, 'Lembrete não existe mais.');
      return 'missing';
    }
    if (input.version !== config.version) {
      return 'stale';
    }
    if (config.status === 'CANCELLED') {
      await this.notifications.cancelPending(config.reminderId, `Cancelado na versão ${config.version}.`);
      return 'cancelled';
    }

    const planned = ReminderSchedule.from(config)
      .occurrencesAfter(now)
      .map((time) => ScheduledNotification.plan(config, time, now));
    await this.notifications.replaceFuture(config.reminderId, config.version, planned, now);
    return 'scheduled';
  }
}
