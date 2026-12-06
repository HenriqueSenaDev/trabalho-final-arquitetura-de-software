import { EligibilityReader } from './eligibility-reader';
import { NotificationProvider, RejectedDeliveryError } from './notification-provider';
import { ScheduledNotificationRepository } from './scheduled-notification.repository';

export const GENERIC_MESSAGE = 'Você tem um lembrete no PersonalHealth. Abra o app para ver.';

export interface DispatchSettings {
  batch: number;
  reservationSeconds: number;
  maxAttempts: number;
  retryBaseSeconds: number;
}

/**
 * Reserva os agendamentos vencidos, revalida estado e versão de cada um logo
 * antes do envio, envia o aviso genérico e registra o resultado. Um aviso de
 * versão substituída ou lembrete cancelado não sai.
 */
export class DispatchDueNoticeUseCase {
  constructor(
    private readonly notifications: ScheduledNotificationRepository,
    private readonly eligibility: EligibilityReader,
    private readonly provider: NotificationProvider,
    private readonly settings: DispatchSettings,
  ) {}

  async execute(now = new Date()): Promise<{ reserved: number; sent: number }> {
    const reservedUntil = new Date(now.getTime() + this.settings.reservationSeconds * 1000);
    const due = await this.notifications.reserveDue(now, this.settings.batch, reservedUntil);
    let sent = 0;

    for (const notification of due) {
      const check = await this.eligibility.check(notification);
      if (!check.eligible) {
        notification.cancel(check.reason);
      } else {
        try {
          await this.provider.send({
            key: notification.deliveryKey,
            destinations: check.destinations,
            message: GENERIC_MESSAGE,
          });
          notification.markSent(check.destinations, new Date());
          sent += 1;
        } catch (error) {
          if (error instanceof RejectedDeliveryError) {
            notification.fail(error.message);
          } else {
            const wait = this.settings.retryBaseSeconds * 2 ** notification.attempts * 1000;
            notification.retry(String(error), new Date(now.getTime() + wait), this.settings.maxAttempts);
          }
        }
      }
      await this.notifications.save(notification);
    }
    return { reserved: due.length, sent };
  }
}
