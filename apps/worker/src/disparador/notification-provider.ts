export interface NotificationRequest {
  /** Chave de idempotência estável por agendamento. */
  key: string;
  destinations: string[];
  /** Mensagem genérica: o provedor externo não recebe conteúdo clínico. */
  message: string;
}

/** Recusa definitiva do provedor (4xx): não adianta tentar de novo. */
export class RejectedDeliveryError extends Error {}

/** Porta: pede a entrega de uma notificação genérica ao provedor externo. */
export abstract class NotificationProvider {
  abstract send(request: NotificationRequest): Promise<void>;
}
