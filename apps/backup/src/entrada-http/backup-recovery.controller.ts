import { BACKUP_RECOVERIES_PATH, RestoreBundleRequest, RestoreBundleResponse } from '@personal-health/contracts';
import { timingSafeEqual } from 'node:crypto';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { BundleIntegrityError, BundleNotFoundError, InvalidRequestError } from '../gerenciador/bundle';
import { RecoverBundleUseCase } from '../gerenciador/recover-bundle.use-case';
import { log } from '../log';

const MAX_BODY_BYTES = 4 * 1024;

/**
 * Controlador HTTP: recebe da Core API a solicitação de restaurar um bundle
 * identificado para um titular e aciona o RecoverBundleUseCase.
 */
export class BackupRecoveryController {
  constructor(
    private readonly recoverBundle: RecoverBundleUseCase,
    /** Segredo compartilhado com a Core API; vazio desliga a checagem (só em desenvolvimento). */
    private readonly token: string,
  ) {}

  listen(port: number, host: string): Server {
    const server = createServer((request, response) => void this.route(request, response));
    server.listen(port, host, () =>
      log.info('Backup recebendo solicitações', { url: `http://${host}:${port}${BACKUP_RECOVERIES_PATH}` }),
    );
    return server;
  }

  async route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.method !== 'POST' || request.url !== BACKUP_RECOVERIES_PATH) {
      return reply(response, 404, { message: 'Rota inexistente.' });
    }
    if (!this.authorized(request.headers.authorization)) {
      return reply(response, 401, { message: 'Não autorizado.' });
    }
    try {
      const body = parse(await readBody(request));
      if (!body) return reply(response, 400, { message: 'Solicitação de recuperação inválida.' });

      const result = await this.recoverBundle.execute(body);
      const payload: RestoreBundleResponse = { ...result, restoredAt: result.restoredAt.toISOString() };
      log.info('Bundle restaurado', { holderId: body.holderId, ...payload });
      return reply(response, 200, payload);
    } catch (error) {
      if (error instanceof InvalidRequestError) return reply(response, 400, { message: error.message });
      if (error instanceof BundleNotFoundError) return reply(response, 404, { message: error.message });
      if (error instanceof BundleIntegrityError) return reply(response, 422, { message: error.message });
      log.error('Falha ao restaurar bundle', { error: String(error) });
      return reply(response, 500, { message: 'Falha ao restaurar o bundle.' });
    }
  }

  private authorized(header: string | undefined): boolean {
    if (!this.token) return true;
    const expected = Buffer.from(`Bearer ${this.token}`);
    const received = Buffer.from(header ?? '');
    return received.length === expected.length && timingSafeEqual(received, expected);
  }
}

function parse(body: string): RestoreBundleRequest | null {
  try {
    const value = JSON.parse(body) as Partial<RestoreBundleRequest>;
    return typeof value.holderId === 'string' && typeof value.bundleId === 'string'
      ? { holderId: value.holderId, bundleId: value.bundleId }
      : null;
  } catch {
    return null;
  }
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString();
      if (body.length > MAX_BODY_BYTES) {
        reject(new InvalidRequestError('Corpo grande demais.'));
        request.destroy();
      }
    });
    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}
