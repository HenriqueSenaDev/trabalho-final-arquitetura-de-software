import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@personal-health/database';
import { Indicator } from '../indicadores/indicator';
import { IndicatorRepository, Period } from '../indicadores/indicator.repository';

@Injectable()
export class PrismaIndicatorRepository extends IndicatorRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async create(indicator: Indicator): Promise<void> {
    const { reading, ...props } = indicator.toProps();
    await this.prisma.indicator.create({ data: { ...props, value: reading.value, unit: reading.unit } });
  }

  async listByHolder(holderId: string, type: string | undefined, period: Period): Promise<Indicator[]> {
    const rows = await this.prisma.indicator.findMany({
      where: {
        holderId,
        ...(type ? { type } : {}),
        measuredAt: { ...(period.from ? { gte: period.from } : {}), ...(period.to ? { lte: period.to } : {}) },
      },
      orderBy: { measuredAt: 'asc' },
    });
    return rows.map(({ value, unit, ...row }) =>
      Indicator.restore({ ...row, reading: { value: value.toNumber(), unit } }),
    );
  }
}
