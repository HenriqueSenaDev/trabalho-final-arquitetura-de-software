import { log } from '../log';
import { DispatchDueNoticeUseCase } from './dispatch-due-notice.use-case';

/**
 * Processador agendado: executa periodicamente o envio dos agendamentos cujo
 * horário chegou. Com o lote cheio, roda de novo na hora; senão espera o
 * intervalo.
 */
export class NotificationDispatcher {
  private running = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly dispatchDueNotice: DispatchDueNoticeUseCase,
    private readonly intervalMs: number,
    private readonly batch: number,
  ) {}

  start(): void {
    this.running = true;
    void this.tick();
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
  }

  private async tick(): Promise<void> {
    if (!this.running) return;
    let delay = this.intervalMs;
    try {
      const { reserved, sent } = await this.dispatchDueNotice.execute();
      if (reserved > 0) log.info('Agendamentos processados', { reserved, sent });
      if (reserved >= this.batch) delay = 0;
    } catch (error) {
      log.error('Falha no ciclo do disparador', { error: String(error) });
    }
    if (this.running) this.timer = setTimeout(() => void this.tick(), delay);
  }
}
