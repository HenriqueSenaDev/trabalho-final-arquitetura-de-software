import { Logger } from '@nestjs/common';
import { REMINDER_EVENTS_PATH, ReminderChangedEvent } from '@personal-health/contracts';
import { ReminderWorkerGateway } from './reminder-worker.gateway';

const ATTEMPTS = 3;
const TIMEOUT_MS = 3000;

/**
 * Implementa a porta enviando o evento direto ao worker por HTTP.
 *
 * O lembrete já está gravado quando o evento sai. Se o worker não responder
 * depois de algumas tentativas, a operação do titular segue: ao iniciar, o
 * worker relê todos os lembretes ativos e refaz a agenda que faltar.
 */
export class HttpReminderWorkerGateway extends ReminderWorkerGateway {
  private readonly logger = new Logger(HttpReminderWorkerGateway.name);

  constructor(private readonly baseUrl: string) {
    super();
  }

  async publish(event: ReminderChangedEvent): Promise<void> {
    if (!this.baseUrl) {
      this.logger.warn('REMINDER_WORKER_URL não configurada: evento não enviado ao worker.');
      return;
    }
    let failure = '';
    for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
      try {
        const response = await fetch(`${this.baseUrl}${REMINDER_EVENTS_PATH}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.ok) return;
        failure = `status ${response.status}`;
        if (response.status < 500) break;
      } catch (error) {
        failure = String(error);
      }
    }
    this.logger.warn(
      `Worker não recebeu o lembrete ${event.reminderId} v${event.version} (${failure}); ` +
        'ele será reconciliado quando o worker iniciar.',
    );
  }
}
