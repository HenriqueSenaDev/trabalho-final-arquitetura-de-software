import { ServiceUnavailableError } from '../infra/errors';
import { BackupGateway } from './backup.gateway';

/**
 * Chama o Serviço de backup e restauração por HTTPS. O serviço ainda não
 * existe neste repositório: sem BACKUP_SERVICE_URL a API responde 503.
 */
export class HttpBackupGateway extends BackupGateway {
  constructor(private readonly baseUrl: string) {
    super();
  }

  async restore(holderId: string, bundleId: string): Promise<{ requestedAt: Date }> {
    if (!this.baseUrl) {
      throw new ServiceUnavailableError('O serviço de backup não está configurado.');
    }
    const response = await fetch(`${this.baseUrl}/recoveries`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ holderId, bundleId }),
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null);
    if (!response?.ok) {
      throw new ServiceUnavailableError('O serviço de backup não respondeu. Tente de novo mais tarde.');
    }
    return { requestedAt: new Date() };
  }
}
