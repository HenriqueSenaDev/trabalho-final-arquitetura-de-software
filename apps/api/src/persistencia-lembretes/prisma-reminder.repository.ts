import { Injectable } from '@nestjs/common';
import { PrismaClient, Reminder as ReminderRow } from '@personal-health/database';
import { Reminder } from '../lembretes/reminder';
import { ReminderRepository } from '../lembretes/reminder.repository';

/** Persistência e consulta dos lembretes no Banco relacional. */
@Injectable()
export class PrismaReminderRepository extends ReminderRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async save(reminder: Reminder): Promise<void> {
    const { id, ...data } = reminder.toProps();
    await this.prisma.reminder.upsert({ where: { id }, create: { id, ...data }, update: data });
  }

  async findByHolderAndId(holderId: string, id: string): Promise<Reminder | null> {
    const row = await this.prisma.reminder.findFirst({ where: { id, holderId } });
    return row ? toDomain(row) : null;
  }

  async findByOrigin(holderId: string, originId: string): Promise<Reminder | null> {
    const row = await this.prisma.reminder.findFirst({ where: { holderId, originId } });
    return row ? toDomain(row) : null;
  }

  async listByHolder(holderId: string, originId?: string): Promise<Reminder[]> {
    const rows = await this.prisma.reminder.findMany({
      where: { holderId, ...(originId ? { originId } : {}) },
      orderBy: { startsAt: 'asc' },
    });
    return rows.map(toDomain);
  }
}

function toDomain(row: ReminderRow): Reminder {
  return Reminder.restore(row);
}
