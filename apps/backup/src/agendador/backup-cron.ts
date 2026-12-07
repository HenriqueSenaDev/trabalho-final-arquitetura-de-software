import { CreateBundleUseCase } from '../gerenciador/create-bundle.use-case';
import { log } from '../log';

/** Agendador: aciona periodicamente a criação dos bundles de backup para os usuários. */
export class BackupCron {
  private running = false;
  private busy = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly createBundle: CreateBundleUseCase,
    private readonly intervalMs: number,
  ) {}

  start(runNow: boolean): void {
    this.running = true;
    this.schedule(runNow ? 0 : this.intervalMs);
  }

  stop(): void {
    this.running = false;
    if (this.timer) clearTimeout(this.timer);
  }

  /** Um ciclo: um bundle por titular. Exposto para testes e execução manual. */
  async runOnce(now = new Date()): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const { created, failed } = await this.createBundle.executeForAll(now);
      log.info('Ciclo de backup concluído', { bundles: created.length, failed: failed.length });
      for (const bundle of created.filter((b) => b.missingAttachments.length > 0)) {
        log.warn('Anexos ausentes no armazenamento', { holderId: bundle.holderId, keys: bundle.missingAttachments });
      }
      for (const failure of failed) log.error('Falha ao gerar bundle', failure);
    } catch (error) {
      log.error('Falha no ciclo de backup', { error: String(error) });
    } finally {
      this.busy = false;
    }
  }

  private schedule(delay: number): void {
    if (!this.running) return;
    this.timer = setTimeout(async () => {
      await this.runOnce();
      this.schedule(this.intervalMs);
    }, delay);
  }
}
