import { ScheduledNotification } from './scheduled-notification';

/** Porta: cria, atualiza e cancela agendamentos, busca os vencidos e registra as tentativas. */
export abstract class ScheduledNotificationRepository {
  /**
   * Deixa como agenda futura do lembrete exatamente `planned` (todos da
   * versão `version`): cancela os pendentes de outras versões e os futuros
   * fora de `planned`, e cria os que faltam. Agendamentos já enviados não se
   * repetem, e um vencido da mesma versão continua na fila do disparador.
   */
  abstract replaceFuture(
    reminderId: string,
    version: number,
    planned: ScheduledNotification[],
    now: Date,
  ): Promise<{ created: number; cancelled: number }>;

  abstract cancelPending(reminderId: string, reason: string): Promise<number>;

  /** Reserva até `limit` agendamentos vencidos, para que outra réplica não os pegue. */
  abstract reserveDue(now: Date, limit: number, reservedUntil: Date): Promise<ScheduledNotification[]>;

  abstract save(notification: ScheduledNotification): Promise<void>;
}
