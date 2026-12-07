import { Indicator, IndicatorProps, RecordIndicatorInput } from './indicator';
import { IndicatorRepository } from './indicator.repository';

export class RecordIndicatorUseCase {
  constructor(private readonly indicators: IndicatorRepository) {}

  async execute(input: RecordIndicatorInput, now = new Date()): Promise<IndicatorProps> {
    const indicator = Indicator.record(input, now);
    await this.indicators.create(indicator);
    return indicator.toProps();
  }
}
