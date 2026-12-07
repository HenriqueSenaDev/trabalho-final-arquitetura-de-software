import { ReminderChangedEvent } from '@personal-health/contracts';

/** Porta: comunica ao worker cada alteração de lembrete, sem depender de HTTP. */
export abstract class ReminderWorkerGateway {
  abstract publish(event: ReminderChangedEvent): Promise<void>;
}
