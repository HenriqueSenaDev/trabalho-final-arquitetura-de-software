import { PrismaClient, Reminder as ReminderRow } from '@personal-health/database';
import { ReminderConfig, ReminderScheduleReader } from '../calculador/reminder-schedule.reader';

/** Lê no banco a configuração e a versão vigente do lembrete, para recalcular a agenda. */
export class PrismaReminderScheduleReader extends ReminderScheduleReader {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async current(reminderId: string): Promise<ReminderConfig | null> {
    const row = await this.prisma.reminder.findUnique({ where: { id: reminderId } });
    return row ? toConfig(row) : null;
  }

  async active(): Promise<ReminderConfig[]> {
    const rows = await this.prisma.reminder.findMany({ where: { status: 'ACTIVE' } });
    return rows.map(toConfig);
  }
}

function toConfig(row: ReminderRow): ReminderConfig {
  return {
    reminderId: row.id,
    holderId: row.holderId,
    kind: row.kind,
    version: row.version,
    status: row.status,
    startsAt: row.startsAt,
    frequency: row.frequency,
    intervalMinutes: row.intervalMinutes,
    endsAt: row.endsAt,
  };
}
