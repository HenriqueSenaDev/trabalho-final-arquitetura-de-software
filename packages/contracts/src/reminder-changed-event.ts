/**
 * ReminderChangedEvent (C4 · Comunicação com o worker): o que a Core API
 * envia por HTTP ao worker a cada mudança de um lembrete. É o único contrato
 * entre os dois contêineres.
 *
 * O evento é genérico: serve para consulta, tratamento ou lembrete avulso.
 * Ao agendar ou reagendar ele leva o instante inicial, a frequência (única
 * ou periódica), o intervalo e o término opcional. A versão permite ao
 * worker descartar eventos antigos.
 */
export type ReminderKind = 'CONSULTATION' | 'TREATMENT' | 'GENERIC';

export type ReminderAction = 'SCHEDULED' | 'RESCHEDULED' | 'CANCELLED';

export type ReminderFrequency = 'SINGLE' | 'PERIODIC';

export interface ReminderChangedEvent {
  reminderId: string;
  holderId: string;
  kind: ReminderKind;
  action: ReminderAction;
  version: number;
  /** Presente em SCHEDULED e RESCHEDULED. */
  schedule?: {
    startsAt: string;
    frequency: ReminderFrequency;
    intervalMinutes: number | null;
    endsAt: string | null;
  };
}

/** Rota do worker que recebe o evento (ReminderWorkerController). */
export const REMINDER_EVENTS_PATH = '/reminder-events';
