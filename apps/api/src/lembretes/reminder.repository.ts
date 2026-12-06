import { Reminder } from './reminder';

/** Porta: salvar o lembrete e buscar a versão vigente que pertence ao titular. */
export abstract class ReminderRepository {
  abstract save(reminder: Reminder): Promise<void>;
  abstract findByHolderAndId(holderId: string, id: string): Promise<Reminder | null>;
  abstract findByOrigin(holderId: string, originId: string): Promise<Reminder | null>;
  abstract listByHolder(holderId: string, originId?: string): Promise<Reminder[]>;
}
