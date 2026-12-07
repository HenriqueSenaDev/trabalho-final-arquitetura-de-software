import { DomainError } from '../infra/errors';
import { BackupGateway, RestoredBundle } from './backup.gateway';

/** Solicita a recuperação de um bundle do próprio titular. */
export class RestoreBundleUseCase {
  constructor(private readonly backup: BackupGateway) {}

  async execute(input: { holderId: string; bundleId: string }): Promise<RestoredBundle> {
    if (!input.bundleId.trim()) {
      throw new DomainError('Informe o ponto de recuperação.');
    }
    return this.backup.restore(input.holderId, input.bundleId.trim());
  }
}
