import { randomUUID } from 'node:crypto';
import { DomainError } from '../infra/errors';

const MIN_INTERVAL_MINUTES = 15;
const MAX_INTERVAL_MINUTES = 7 * 24 * 60;

export interface TreatmentCommand {
  name: string;
  dosage?: string | null;
  intervalMinutes: number;
  startsAt: Date;
  endsAt?: Date | null;
}

export interface TreatmentProps {
  id: string;
  holderId: string;
  name: string;
  dosage: string | null;
  intervalMinutes: number;
  startsAt: Date;
  endsAt: Date | null;
  version: number;
  createdAt: Date;
}

/** Agregado Treatment: medicação com frequência de doses, início e término opcional. */
export class Treatment {
  private constructor(private props: TreatmentProps) {}

  static create(holderId: string, command: TreatmentCommand, now = new Date()): Treatment {
    return new Treatment(Treatment.valid({ id: randomUUID(), holderId, version: 1, createdAt: now, ...normalize(command) }));
  }

  static restore(props: TreatmentProps): Treatment {
    return new Treatment({ ...props });
  }

  revise(command: TreatmentCommand): void {
    this.props = Treatment.valid({ ...this.props, ...normalize(command), version: this.props.version + 1 });
  }

  close(at: Date): void {
    if (at.getTime() <= this.props.startsAt.getTime()) {
      throw new DomainError('O tratamento precisa terminar depois de começar.');
    }
    this.props = { ...this.props, endsAt: at, version: this.props.version + 1 };
  }

  /** Ainda há doses depois de agora? Sem término, o tratamento é contínuo. */
  hasDosesAfter(now: Date): boolean {
    return !this.props.endsAt || this.props.endsAt.getTime() > now.getTime();
  }

  belongsTo(holderId: string): boolean {
    return this.props.holderId === holderId;
  }

  get id(): string {
    return this.props.id;
  }

  toProps(): TreatmentProps {
    return { ...this.props };
  }

  private static valid(props: TreatmentProps): TreatmentProps {
    if (!props.name) {
      throw new DomainError('Informe o nome do tratamento.');
    }
    const interval = props.intervalMinutes;
    if (!Number.isInteger(interval) || interval < MIN_INTERVAL_MINUTES || interval > MAX_INTERVAL_MINUTES) {
      throw new DomainError('O intervalo entre doses precisa ser de 15 minutos a 7 dias.');
    }
    if (props.endsAt && props.endsAt.getTime() <= props.startsAt.getTime()) {
      throw new DomainError('O tratamento precisa terminar depois de começar.');
    }
    return props;
  }
}

function normalize(command: TreatmentCommand) {
  return {
    name: command.name.trim(),
    dosage: command.dosage?.trim() || null,
    intervalMinutes: command.intervalMinutes,
    startsAt: command.startsAt,
    endsAt: command.endsAt ?? null,
  };
}
