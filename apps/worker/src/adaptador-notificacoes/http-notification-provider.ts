import { NotificationProvider, NotificationRequest, RejectedDeliveryError } from '../disparador/notification-provider';

/** Destino que o provedor de push aceita: o push token que o aplicativo obteve. */
const PUSH_TOKEN = /^Expo(nent)?PushToken\[.+\]$/;
const TITLE = 'PersonalHealth';

interface PushTicket {
  status: 'ok' | 'error';
  message?: string;
  details?: { error?: string };
}

/**
 * Envia a notificação ao provedor por HTTP (serviço de push da Expo, que
 * entrega no aparelho), com a chave de idempotência estável do agendamento
 * no cabeçalho Idempotency-Key e nos dados da mensagem. O texto é o aviso
 * genérico: nenhum conteúdo clínico sai do sistema.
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
    const destinations = request.destinations.filter((destination) => PUSH_TOKEN.test(destination));
    if (destinations.length === 0) {
      throw new RejectedDeliveryError('Nenhum aparelho ativo com push token.');
    }

    const response = await fetch(this.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'Idempotency-Key': request.key,
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify(
        destinations.map((to) => ({ to, title: TITLE, body: request.message, sound: 'default', data: { key: request.key } })),
      ),
      signal: AbortSignal.timeout(this.timeoutSeconds * 1000),
    });
    if (!response.ok) {
      const retryable = response.status >= 500 || response.status === 408 || response.status === 429;
      const reason = `Provedor respondeu ${response.status}`;
      throw retryable ? new Error(reason) : new RejectedDeliveryError(reason);
    }

    // Um recibo por destino: basta um aparelho aceitar para o aviso contar como entregue.
    const tickets = ((await response.json().catch(() => null)) as { data?: PushTicket[] } | null)?.data ?? [];
    if (tickets.length === 0 || tickets.some((ticket) => ticket.status === 'ok')) return;

    const errors = tickets.map((ticket) => ticket.details?.error ?? ticket.message ?? 'erro');
    const reason = `Provedor recusou: ${[...new Set(errors)].join(', ')}`;
    // Aparelho desregistrado não volta a aceitar; limite de envio passa.
    throw errors.every((error) => error === 'DeviceNotRegistered') ? new RejectedDeliveryError(reason) : new Error(reason);
  }
}
