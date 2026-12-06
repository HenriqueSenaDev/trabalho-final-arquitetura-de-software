import { Prisma, PrismaClient } from '@personal-health/database';
import {
  ScheduledNotification,
  ScheduledNotificationProps,
} from '../disparador/scheduled-notification';
import { ScheduledNotificationRepository } from '../disparador/scheduled-notification.repository';

interface ReservedRow {
  id: string;
  reminder_id: string;
  holder_id: string;
  kind: ScheduledNotificationProps['kind'];
  scheduled_for: Date;
  version: number;
  status: ScheduledNotificationProps['status'];
  destinations: string[] | null;
  attempts: number;
  last_error: string | null;
  reserved_until: Date | null;
  sent_at: Date | null;
  created_at: Date;
}

/** Persiste os agendamentos, reserva os vencidos e registra os resultados. */
export class PrismaScheduledNotificationRepository extends ScheduledNotificationRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async replaceFuture(
    reminderId: string,
    version: number,
    planned: ScheduledNotification[],
    now: Date,
  ): Promise<{ created: number; cancelled: number }> {
    const times = planned.map((notification) => notification.toProps().scheduledFor);
    const [cancelled, created] = await this.prisma.$transaction([
      this.prisma.scheduledNotification.updateMany({
        where: {
          reminderId,
          status: 'PENDING',
          OR: [
            { version: { not: version } },
            { scheduledFor: { gt: now, notIn: times } },
          ],
        },
        data: { status: 'CANCELLED', lastError: `Substituído pela versão ${version}.`, reservedUntil: null },
      }),
      this.prisma.scheduledNotification.createMany({
        data: planned.map((notification) => notification.toProps()),
        skipDuplicates: true,
      }),
    ]);
    return { created: created.count, cancelled: cancelled.count };
  }

  async cancelPending(reminderId: string, reason: string): Promise<number> {
    const { count } = await this.prisma.scheduledNotification.updateMany({
      where: { reminderId, status: 'PENDING' },
      data: { status: 'CANCELLED', lastError: reason, reservedUntil: null },
    });
    return count;
  }

  /** Um único UPDATE com SKIP LOCKED: várias réplicas podem rodar sem pegar o mesmo agendamento. */
  async reserveDue(now: Date, limit: number, reservedUntil: Date): Promise<ScheduledNotification[]> {
    const rows = await this.prisma.$queryRaw<ReservedRow[]>`
      UPDATE scheduled_notifications
         SET reserved_until = ${utc(reservedUntil)}
       WHERE id IN (
         SELECT id FROM scheduled_notifications
          WHERE status = 'PENDING'
            AND scheduled_for <= ${utc(now)}
            AND (reserved_until IS NULL OR reserved_until < ${utc(now)})
          ORDER BY scheduled_for
          LIMIT ${limit}
          FOR UPDATE SKIP LOCKED
       )
      RETURNING *
    `;
    return rows.map((row) =>
      ScheduledNotification.restore({
        id: row.id,
        reminderId: row.reminder_id,
        holderId: row.holder_id,
        kind: row.kind,
        scheduledFor: new Date(row.scheduled_for),
        version: row.version,
        status: row.status,
        destinations: row.destinations ?? [],
        attempts: row.attempts,
        lastError: row.last_error,
        reservedUntil: row.reserved_until ? new Date(row.reserved_until) : null,
        sentAt: row.sent_at ? new Date(row.sent_at) : null,
        createdAt: new Date(row.created_at),
      }),
    );
  }

  async save(notification: ScheduledNotification): Promise<void> {
    const { id, status, destinations, attempts, lastError, reservedUntil, sentAt } = notification.toProps();
    await this.prisma.scheduledNotification.update({
      where: { id },
      data: { status, destinations, attempts, lastError, reservedUntil, sentAt },
    });
  }
}

/** As colunas são `timestamp` em UTC: os instantes entram como texto ISO. */
function utc(instant: Date): Prisma.Sql {
  return Prisma.sql`${instant.toISOString()}::timestamp`;
}
