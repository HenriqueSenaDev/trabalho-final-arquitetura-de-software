import { NotFoundError } from '../infra/errors';
import { Reminder } from './reminder';
import { ReminderRepository } from './reminder.repository';

/** Um lembrete é indicado pelo próprio id ou pelo registro de origem (consulta, tratamento). */
export type ReminderRef = { holderId: string } & ({ reminderId: string } | { originId: string });

export async function findReminder(reminders: ReminderRepository, ref: ReminderRef): Promise<Reminder | null> {
  if ('reminderId' in ref) {
    const reminder = await reminders.findByHolderAndId(ref.holderId, ref.reminderId);
    if (!reminder) throw new NotFoundError('Lembrete');
    return reminder;
  }
  return reminders.findByOrigin(ref.holderId, ref.originId);
}
