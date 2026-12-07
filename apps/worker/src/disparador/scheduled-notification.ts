import { ReminderKind } from '@personal-health/contracts';
import { randomUUID } from 'node:crypto';

export type ScheduledNotificationStatus = 'PENDING' | 'SENT' | 'FAILED' | 'CANCELLED';

export interface ScheduledNotificationProps {
  id: string;
  reminderId: string;
  holderId: string;
  kind: ReminderKind;
  scheduledFor: Date;
  version: number;
  status: ScheduledNotificationStatus;
  destinations: string[];
  attempts: number;
  lastError: string | null;
  /** Enquanto no futuro, o envio está reservado por uma réplica (ou esperando nova tentativa). */
  reservedUntil: Date | null;
  sentAt: Date | null;
  createdAt: Date;
}

/**
 * Entidade · reserva persistente: um envio agendado de uma versão do
 * lembrete. Guarda aviso, titular, tipo, instante, versão, estado, destino e
 * tentativas.
 */
export class ScheduledNotification {
  private constructor(private props: ScheduledNotificationProps) {}

  static plan(
    reminder: { reminderId: string; holderId: string; kind: ReminderKind; version: number },
    scheduledFor: Date,
    now: Date,
  ): ScheduledNotification {
    return new ScheduledNotification({
      id: randomUUID(),
      reminderId: reminder.reminderId,
      holderId: reminder.holderId,
      kind: reminder.kind,
      version: reminder.version,
      scheduledFor,
      status: 'PENDING',
      destinations: [],
      attempts: 0,
      lastError: null,
      reservedUntil: null,
      sentAt: null,
      createdAt: now,
    });
  }

  static restore(props: ScheduledNotificationProps): ScheduledNotification {
    return new ScheduledNotification({ ...props, destinations: [...props.destinations] });
  }

  /** Chave estável por agendamento: o provedor descarta um envio repetido com a mesma chave. */
  get deliveryKey(): string {
    return this.props.id;
  }

  markSent(destinations: string[], now: Date): void {
    this.props = { ...this.props, status: 'SENT', destinations, attempts: this.props.attempts + 1, sentAt: now, reservedUntil: null, lastError: null };
  }

  /** Falha passageira: tenta de novo depois de `retryAt`, até o limite de tentativas. */
  retry(error: string, retryAt: Date, maxAttempts: number): void {
    const attempts = this.props.attempts + 1;
    this.props =
      attempts >= maxAttempts
        ? { ...this.props, attempts, status: 'FAILED', lastError: error, reservedUntil: null }
        : { ...this.props, attempts, lastError: error, reservedUntil: retryAt };
  }

  fail(error: string): void {
    this.props = { ...this.props, attempts: this.props.attempts + 1, status: 'FAILED', lastError: error, reservedUntil: null };
  }

  cancel(reason: string): void {
    this.props = { ...this.props, status: 'CANCELLED', lastError: reason, reservedUntil: null };
  }

  get id(): string {
    return this.props.id;
  }

  get reminderId(): string {
    return this.props.reminderId;
  }

  get holderId(): string {
    return this.props.holderId;
  }

  get version(): number {
    return this.props.version;
  }

  get attempts(): number {
    return this.props.attempts;
  }

  get status(): ScheduledNotificationStatus {
    return this.props.status;
  }

  toProps(): ScheduledNotificationProps {
    return { ...this.props, destinations: [...this.props.destinations] };
  }
}
