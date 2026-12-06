import { ReminderProps } from './reminder';
import { ReminderRepository } from './reminder.repository';

/** Lista os lembretes do titular, ou o da origem indicada (o detalhe de uma consulta mostra o aviso dela). */
export class ListRemindersUseCase {
  constructor(private readonly reminders: ReminderRepository) {}

  async execute(input: { holderId: string; originId?: string }): Promise<ReminderProps[]> {
    const reminders = await this.reminders.listByHolder(input.holderId, input.originId);
    return reminders.map((reminder) => reminder.toProps());
  }
}
