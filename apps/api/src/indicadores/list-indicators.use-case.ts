import { DomainError } from '../infra/errors';
import { IndicatorProps } from './indicator';
import { IndicatorRepository, Period } from './indicator.repository';

/** Evolução de um indicador no período, da medição mais antiga para a mais recente. */
export class ListIndicatorsUseCase {
  constructor(private readonly indicators: IndicatorRepository) {}

  async execute(input: { holderId: string; type?: string; period: Period }): Promise<IndicatorProps[]> {
    const { from, to } = input.period;
    if (from && to && from.getTime() > to.getTime()) {
      throw new DomainError('O início do período precisa ser antes do fim.');
    }
    const indicators = await this.indicators.listByHolder(input.holderId, input.type?.trim() || undefined, input.period);
    return indicators.map((indicator) => indicator.toProps());
  }
}
