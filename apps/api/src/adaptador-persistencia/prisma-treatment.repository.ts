import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@personal-health/database';
import { Treatment } from '../historico/treatment';
import { TreatmentRepository } from '../historico/treatment.repository';

@Injectable()
export class PrismaTreatmentRepository extends TreatmentRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async save(treatment: Treatment): Promise<void> {
    const { id, ...data } = treatment.toProps();
    await this.prisma.treatment.upsert({ where: { id }, create: { id, ...data }, update: data });
  }

  async findByHolderAndId(holderId: string, id: string): Promise<Treatment | null> {
    const row = await this.prisma.treatment.findFirst({ where: { id, holderId } });
    return row ? Treatment.restore(row) : null;
  }
}
