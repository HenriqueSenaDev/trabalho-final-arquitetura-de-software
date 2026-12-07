import { RecoverAccessUseCase } from '../../src/acesso-conta/recover-access.use-case';
import { ResolveSessionUseCase } from '../../src/acesso-conta/resolve-session.use-case';
import { RevokeDeviceUseCase } from '../../src/acesso-conta/revoke-device.use-case';
import { AccessDeniedError, NotFoundError } from '../../src/infra/errors';
import { ANA, FakeRecoveryChannel, InMemorySessions, RecordedAudit } from './em-memoria';

describe('Acesso à Conta', () => {
  it('recuperar o acesso abre a sessão do aparelho, que resolve o titular', async () => {
    const sessions = new InMemorySessions();
    const audit = new RecordedAudit();
    const session = await new RecoverAccessUseCase(new FakeRecoveryChannel(), sessions).execute({
      proof: { email: 'ana@personalhealth.dev', secret: 'senha-da-ana' },
      deviceId: 'celular-ana',
    });
    const resolved = await new ResolveSessionUseCase(sessions, audit).execute({ token: session.token, route: 'GET /timeline' });
    expect(resolved).toEqual({ holderId: ANA, holderName: 'Ana Souza', deviceId: 'celular-ana' });
    expect(audit.denied).toEqual([]);
  });

  it('prova errada não abre sessão', async () => {
    await expect(
      new RecoverAccessUseCase(new FakeRecoveryChannel(), new InMemorySessions()).execute({
        proof: { email: 'ana@personalhealth.dev', secret: 'outra' },
        deviceId: 'x',
      }),
    ).rejects.toThrow(AccessDeniedError);
  });

  it('sessão inválida fica na auditoria, só com a rota', async () => {
    const audit = new RecordedAudit();
    const result = await new ResolveSessionUseCase(new InMemorySessions(), audit).execute({ token: 'falso', route: 'GET /health-records/:id' });
    expect(result).toBeNull();
    expect(audit.denied).toEqual(['GET /health-records/:id']);
  });

  it('revogar o aparelho encerra a sessão; aparelho desconhecido é 404', async () => {
    const sessions = new InMemorySessions();
    const session = await sessions.open(ANA, 'celular-ana');
    const revoke = new RevokeDeviceUseCase(sessions);
    await revoke.execute({ holderId: ANA, deviceId: 'celular-ana' });
    expect(await sessions.active(session.token)).toBeNull();
    await expect(revoke.execute({ holderId: ANA, deviceId: 'celular-ana' })).rejects.toThrow(NotFoundError);
  });
});
