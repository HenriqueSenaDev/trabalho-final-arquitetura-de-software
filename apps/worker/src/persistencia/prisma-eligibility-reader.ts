import { PrismaClient } from '@personal-health/database';
import { Eligibility, EligibilityReader } from '../disparador/eligibility-reader';
import { ScheduledNotification } from '../disparador/scheduled-notification';

/**
 * Confere no banco, logo antes do envio: o lembrete ainda está ativo e na
 * mesma versão do agendamento, e o titular tem aparelho com sessão ativa.
 */
export class PrismaEligibilityReader extends EligibilityReader {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async check(notification: ScheduledNotification): Promise<Eligibility> {
    const reminder = await this.prisma.reminder.findUnique({ where: { id: notification.reminderId } });
    if (!reminder || reminder.status !== 'ACTIVE') {
      return { eligible: false, reason: 'Lembrete cancelado ou excluído.' };
    }
    if (reminder.version !== notification.version) {
      return { eligible: false, reason: `Versão ${notification.version} substituída pela ${reminder.version}.` };
    }
    const sessions = await this.prisma.session.findMany({
      where: { holderId: notification.holderId, revokedAt: null },
      select: { deviceId: true },
      distinct: ['deviceId'],
    });
    if (sessions.length === 0) {
      return { eligible: false, reason: 'Nenhum aparelho com sessão ativa.' };
    }
    return { eligible: true, destinations: sessions.map((session) => session.deviceId) };
  }
}
