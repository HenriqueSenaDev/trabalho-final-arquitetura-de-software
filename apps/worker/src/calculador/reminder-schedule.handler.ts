import { ReminderChangedEvent } from '@personal-health/contracts';
import { log } from '../log';
import { ReminderScheduleReader } from './reminder-schedule.reader';
import { ReviseReminderScheduleUseCase, RevisionResult } from './revise-reminder-schedule.use-case';

/**
 * Recebe os eventos genéricos de criação, alteração ou cancelamento e aciona
 * a revisão da agenda. Ao iniciar, reconcilia todos os lembretes ativos:
 * cobre eventos que a Core API mandou enquanto o worker estava fora do ar.
 */
export class ReminderScheduleHandler {
  constructor(
    private readonly revise: ReviseReminderScheduleUseCase,
    private readonly reader: ReminderScheduleReader,
  ) {}

  async handle(event: ReminderChangedEvent): Promise<RevisionResult> {
    const result = await this.revise.execute({ reminderId: event.reminderId, version: event.version });
    log.info('Evento de lembrete', { reminderId: event.reminderId, action: event.action, version: event.version, result });
    return result;
  }

  async reconcile(): Promise<number> {
    const reminders = await this.reader.active();
    for (const reminder of reminders) {
      await this.revise.execute({ reminderId: reminder.reminderId, version: reminder.version });
    }
    log.info('Agenda reconciliada', { reminders: reminders.length });
    return reminders.length;
  }
}
