import { Indicator } from './indicator';

/** Período da consulta de evolução; os dois limites são opcionais. */
export interface Period {
  from?: Date;
  to?: Date;
}

/** Porta: medições do titular. */
export abstract class IndicatorRepository {
  abstract create(indicator: Indicator): Promise<void>;
  abstract listByHolder(holderId: string, type: string | undefined, period: Period): Promise<Indicator[]>;
}
