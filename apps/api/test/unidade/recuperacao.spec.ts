import { BackupGateway, RestoredBundle } from '../../src/recuperacao-dados/backup.gateway';
import { HttpBackupGateway } from '../../src/recuperacao-dados/http-backup.gateway';
import { RestoreBundleUseCase } from '../../src/recuperacao-dados/restore-bundle.use-case';
import { DomainError, NotFoundError, ServiceUnavailableError } from '../../src/infra/errors';

class FakeBackup extends BackupGateway {
  calls: [string, string][] = [];
  async restore(holderId: string, bundleId: string): Promise<RestoredBundle> {
    this.calls.push([holderId, bundleId]);
    return { bundleId, restoredAt: new Date(), records: 3, attachments: 1 };
  }
}

describe('Recuperação de dados', () => {
  it('pede ao serviço de backup o bundle do próprio titular', async () => {
    const backup = new FakeBackup();
    const result = await new RestoreBundleUseCase(backup).execute({ holderId: 'h1', bundleId: ' 20261201T000000000Z ' });
    expect(backup.calls).toEqual([['h1', '20261201T000000000Z']]);
    expect(result.records).toBe(3);
  });

  it('recusa ponto de recuperação vazio', async () => {
    await expect(new RestoreBundleUseCase(new FakeBackup()).execute({ holderId: 'h1', bundleId: ' ' })).rejects.toThrow(DomainError);
  });

  describe('HttpBackupGateway', () => {
    const realFetch = global.fetch;
    afterEach(() => {
      global.fetch = realFetch;
    });
    const respond = (status: number, body: unknown = {}) => {
      global.fetch = jest.fn().mockResolvedValue(new Response(JSON.stringify(body), { status }));
    };

    it('sem URL configurada: serviço indisponível', async () => {
      await expect(new HttpBackupGateway('', '').restore('h1', 'b1')).rejects.toThrow(ServiceUnavailableError);
    });

    it('envia o segredo e converte a resposta do contrato', async () => {
      respond(200, { bundleId: 'b1', restoredAt: '2026-12-06T00:00:00.000Z', records: 2, attachments: 0 });
      const result = await new HttpBackupGateway('http://backup', 's3gr3do').restore('h1', 'b1');
      expect(result.restoredAt).toEqual(new Date('2026-12-06T00:00:00.000Z'));
      const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
      expect(url).toBe('http://backup/recoveries');
      expect(init.headers.Authorization).toBe('Bearer s3gr3do');
      expect(JSON.parse(init.body)).toEqual({ holderId: 'h1', bundleId: 'b1' });
    });

    it('404 do serviço vira 404 para o titular; 5xx vira 503', async () => {
      respond(404);
      await expect(new HttpBackupGateway('http://backup', '').restore('h1', 'b1')).rejects.toThrow(NotFoundError);
      respond(500);
      await expect(new HttpBackupGateway('http://backup', '').restore('h1', 'b1')).rejects.toThrow(ServiceUnavailableError);
    });
  });
});
