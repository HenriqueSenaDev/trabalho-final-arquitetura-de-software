import { DomainError } from '../infra/errors';

/** Pedido de aviso de uma consulta: quantos minutos antes. */
export interface ConsultationReminderRequest {
  minutesBefore: number;
}

/** Instante do aviso; recusa antes de gravar qualquer coisa se ele cairia no passado. */
export function reminderInstant(occurredAt: Date, request: ConsultationReminderRequest, now: Date): Date {
  const instant = new Date(occurredAt.getTime() - request.minutesBefore * 60_000);
  if (occurredAt.getTime() <= now.getTime()) {
    throw new DomainError('Só é possível pedir aviso para uma consulta futura.');
  }
  if (instant.getTime() <= now.getTime()) {
    throw new DomainError('Com essa antecedência o aviso ficaria no passado.');
  }
  return instant;
}
