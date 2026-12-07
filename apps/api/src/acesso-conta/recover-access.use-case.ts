import { AccessDeniedError, DomainError } from '../infra/errors';
import { Session } from './holder-context';
import { RecoveryChannel, RecoveryProof } from './recovery-channel';
import { SessionRepository } from './session.repository';

/** Recupera o acesso à conta individual: confere a prova e abre a sessão do aparelho. */
export class RecoverAccessUseCase {
  constructor(
    private readonly channel: RecoveryChannel,
    private readonly sessions: SessionRepository,
  ) {}

  async execute(input: { proof: RecoveryProof; deviceId: string }): Promise<Session> {
    const deviceId = input.deviceId.trim();
    if (!deviceId) {
      throw new DomainError('Informe o identificador do aparelho.');
    }
    const holderId = await this.channel.verify(input.proof);
    if (!holderId) {
      throw new AccessDeniedError('E-mail ou senha incorretos.');
    }
    return this.sessions.open(holderId, deviceId);
  }
}
