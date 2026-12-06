import { NotificationProvider, NotificationRequest, RejectedDeliveryError } from '../disparador/notification-provider';

/**
 * Envia a notificação ao provedor por HTTP, com a chave de idempotência
 * estável do agendamento no cabeçalho Idempotency-Key.
 */
export class HttpNotificationProvider extends NotificationProvider {
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly timeoutSeconds: number,
  ) {
    super();
    if (!url) {
      throw new Error('NOTIFICATION_PROVIDER_URL é obrigatória para o provedor http.');
    }
  }

  async send(request: NotificationRequest): Promise<void> {
    const response = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': request.key,
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.timeoutSeconds * 1000),
    });
    if (response.ok) return;
    const retryable = response.status >= 500 || response.status === 408 || response.status === 429;
    const reason = `Provedor respondeu ${response.status}`;
    throw retryable ? new Error(reason) : new RejectedDeliveryError(reason);
  }
}
