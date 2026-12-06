import { ReminderFrequency, ReminderKind } from '@personal-health/contracts';

/** Configuração vigente de um lembrete, como a Core API gravou. */
export interface ReminderConfig {
  reminderId: string;
  holderId: string;
  kind: ReminderKind;
  version: number;
  status: 'ACTIVE' | 'CANCELLED';
  startsAt: Date;
  frequency: ReminderFrequency;
  intervalMinutes: number | null;
  endsAt: Date | null;
}

/** Porta: consulta a configuração genérica de frequência e a versão vigente do aviso. */
export abstract class ReminderScheduleReader {
  abstract current(reminderId: string): Promise<ReminderConfig | null>;
  /** Lembretes ativos, para reconciliar a agenda quando o worker inicia. */
  abstract active(): Promise<ReminderConfig[]>;
}
