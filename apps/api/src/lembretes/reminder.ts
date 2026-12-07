import {
  ReminderAction,
  ReminderChangedEvent,
  ReminderFrequency,
  ReminderKind,
} from '@personal-health/contracts';
import { randomUUID } from 'node:crypto';
import { DomainError } from '../infra/errors';

export type ReminderStatus = 'ACTIVE' | 'CANCELLED';

const MIN_INTERVAL_MINUTES = 15;
const MAX_INTERVAL_MINUTES = 7 * 24 * 60;

/** Quando avisar: uma vez (SINGLE) ou a cada intervalo, de startsAt até endsAt (PERIODIC). */
export interface ReminderScheduleInput {
  startsAt: Date;
  frequency: ReminderFrequency;
  intervalMinutes?: number | null;
  endsAt?: Date | null;
}

export interface ScheduleReminderInput extends ReminderScheduleInput {
  holderId: string;
  /** Registro de origem (consulta, tratamento); ausente num lembrete avulso. */
  originId?: string | null;
  kind: ReminderKind;
  title: string;
}

export interface ReminderProps {
  id: string;
  holderId: string;
  originId: string | null;
  kind: ReminderKind;
  title: string;
  frequency: ReminderFrequency;
  startsAt: Date;
  intervalMinutes: number | null;
  endsAt: Date | null;
  status: ReminderStatus;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Agregado Reminder: lembrete genérico do titular. Mantém origem, tipo,
 * frequência, instante, estado e versão. Toda alteração (reconfigurar,
 * reagendar, cancelar) gera uma versão nova; o worker só entrega a vigente.
 */
export class Reminder {
  private constructor(private props: ReminderProps) {}

  static schedule(input: ScheduleReminderInput, now = new Date()): Reminder {
    const title = input.title.trim();
    if (!title) {
      throw new DomainError('O lembrete precisa de um título.');
    }
    const reminder = new Reminder({
      id: randomUUID(),
      holderId: input.holderId,
      originId: input.originId ?? null,
      kind: input.kind,
      title,
      ...Reminder.validSchedule(input, now),
      status: 'ACTIVE',
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
    return reminder;
  }

  static restore(props: ReminderProps): Reminder {
    return new Reminder({ ...props });
  }

  /** Nova configuração para o mesmo lembrete (ex.: tratamento revisado). Reativa se estava cancelado. */
  reconfigure(input: ReminderScheduleInput & { title: string }, now = new Date()): void {
    const title = input.title.trim() || this.props.title;
    this.props = {
      ...this.props,
      title,
      ...Reminder.validSchedule(input, now),
      status: 'ACTIVE',
      version: this.props.version + 1,
      updatedAt: now,
    };
  }

  /** Muda o instante inicial, mantendo frequência, intervalo e término. */
  reschedule(startsAt: Date, now = new Date()): void {
    this.ensureActive();
    this.props = {
      ...this.props,
      ...Reminder.validSchedule({ ...this.props, startsAt }, now),
      version: this.props.version + 1,
      updatedAt: now,
    };
  }

  cancel(now = new Date()): void {
    this.ensureActive();
    this.props = {
      ...this.props,
      status: 'CANCELLED',
      version: this.props.version + 1,
      updatedAt: now,
    };
  }

  toEvent(action: ReminderAction): ReminderChangedEvent {
    const { id, holderId, kind, version, startsAt, frequency, intervalMinutes, endsAt } = this.props;
    return {
      reminderId: id,
      holderId,
      kind,
      action,
      version,
      schedule:
        action === 'CANCELLED'
          ? undefined
          : {
              startsAt: startsAt.toISOString(),
              frequency,
              intervalMinutes,
              endsAt: endsAt?.toISOString() ?? null,
            },
    };
  }

  belongsTo(holderId: string): boolean {
    return this.props.holderId === holderId;
  }

  get id(): string {
    return this.props.id;
  }

  get isActive(): boolean {
    return this.props.status === 'ACTIVE';
  }

  get startsAt(): Date {
    return this.props.startsAt;
  }

  toProps(): ReminderProps {
    return { ...this.props };
  }

  private ensureActive(): void {
    if (this.props.status !== 'ACTIVE') {
      throw new DomainError('Este lembrete já está cancelado.');
    }
  }

  private static validSchedule(input: ReminderScheduleInput, now: Date) {
    const startsAt = input.startsAt;
    const endsAt = input.endsAt ?? null;
    if (Number.isNaN(startsAt.getTime())) {
      throw new DomainError('Informe quando o lembrete começa.');
    }
    if (input.frequency === 'SINGLE') {
      if (startsAt.getTime() <= now.getTime()) {
        throw new DomainError('O aviso precisa ser para um horário no futuro.');
      }
      return { frequency: input.frequency, startsAt, intervalMinutes: null, endsAt: null };
    }

    const interval = input.intervalMinutes ?? 0;
    if (!Number.isInteger(interval) || interval < MIN_INTERVAL_MINUTES || interval > MAX_INTERVAL_MINUTES) {
      throw new DomainError('O intervalo entre avisos precisa ser de 15 minutos a 7 dias.');
    }
    if (endsAt && endsAt.getTime() <= startsAt.getTime()) {
      throw new DomainError('O término precisa ser depois do início.');
    }
    if (endsAt && endsAt.getTime() <= now.getTime()) {
      throw new DomainError('O término do lembrete já passou.');
    }
    return { frequency: input.frequency, startsAt, intervalMinutes: interval, endsAt };
  }
}
