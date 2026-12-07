import { randomUUID } from 'node:crypto';
import { DomainError } from '../infra/errors';

/** Leitura de uma medição: valor e unidade (ex.: 68,4 kg; 92 mg/dL). */
export interface Reading {
  value: number;
  unit: string;
}

export interface IndicatorProps {
  id: string;
  holderId: string;
  type: string;
  reading: Reading;
  measuredAt: Date;
  createdAt: Date;
}

export interface RecordIndicatorInput {
  holderId: string;
  type: string;
  value: number;
  unit: string;
  measuredAt: Date;
}

/** Agregado Indicator: medição manual de um indicador de saúde (peso, glicemia, pressão…). */
export class Indicator {
  private constructor(private readonly props: IndicatorProps) {}

  static record(input: RecordIndicatorInput, now = new Date()): Indicator {
    const type = input.type.trim();
    const unit = input.unit.trim();
    if (!type || !unit) {
      throw new DomainError('Informe o tipo e a unidade da medição.');
    }
    if (!Number.isFinite(input.value)) {
      throw new DomainError('O valor da medição precisa ser numérico.');
    }
    if (input.measuredAt.getTime() > now.getTime()) {
      throw new DomainError('A medição não pode estar no futuro.');
    }
    return new Indicator({
      id: randomUUID(),
      holderId: input.holderId,
      type,
      reading: { value: input.value, unit },
      measuredAt: input.measuredAt,
      createdAt: now,
    });
  }

  static restore(props: IndicatorProps): Indicator {
    return new Indicator({ ...props, reading: { ...props.reading } });
  }

  toProps(): IndicatorProps {
    return { ...this.props, reading: { ...this.props.reading } };
  }
}
