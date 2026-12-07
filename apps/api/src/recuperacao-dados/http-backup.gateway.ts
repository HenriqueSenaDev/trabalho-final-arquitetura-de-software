import {
  BACKUP_RECOVERIES_PATH,
  RestoreBundleRequest,
  RestoreBundleResponse,
} from '@personal-health/contracts';
import { DomainError, NotFoundError, ServiceUnavailableError } from '../infra/errors';
import { BackupGateway, RestoredBundle } from './backup.gateway';

const TIMEOUT_MS = 60_000;

/**
 * Chama o Serviço de backup e restauração por HTTPS / JSON (contrato em
 * packages/contracts). Sem BACKUP_SERVICE_URL a API responde 503.
 */
export class HttpBackupGateway extends BackupGateway {
  constructor(
    private readonly baseUrl: string,
    private readonly token: string,
  ) {
    super();
  }

  async restore(holderId: string, bundleId: string): Promise<RestoredBundle> {
    if (!this.baseUrl) {
      throw new ServiceUnavailableError('O serviço de backup não está configurado.');
    }
    const body: RestoreBundleRequest = { holderId, bundleId };
    const response = await fetch(`${this.baseUrl}${BACKUP_RECOVERIES_PATH}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => null);

    if (response?.status === 404) throw new NotFoundError('Ponto de recuperação');
    if (response?.status === 400 || response?.status === 422) {
      throw new DomainError('Não foi possível restaurar este ponto de recuperação.');
    }
    if (!response?.ok) {
      throw new ServiceUnavailableError('O serviço de backup não respondeu. Tente de novo mais tarde.');
    }
    const result = (await response.json()) as RestoreBundleResponse;
    return { ...result, restoredAt: new Date(result.restoredAt) };
  }
}
