import { NotFoundError } from '../infra/errors';
import { SessionRepository } from './session.repository';

/** Revoga a sessão de um aparelho do titular (sair ou aparelho perdido). Ele deixa de receber avisos. */
export class RevokeDeviceUseCase {
  constructor(private readonly sessions: SessionRepository) {}

  async execute(input: { holderId: string; deviceId: string }): Promise<void> {
    const revoked = await this.sessions.revokeDevice(input.holderId, input.deviceId);
    if (!revoked) {
      throw new NotFoundError('Aparelho');
    }
  }
}
