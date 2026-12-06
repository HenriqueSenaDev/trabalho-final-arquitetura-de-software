import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@personal-health/database';
import { RecoveryChannel, RecoveryProof } from '../acesso-conta/recovery-channel';
import { passwordMatches } from './password-hash';

/**
 * Adaptador do RecoveryChannel enquanto o canal verificado (e-mail/SMS) não
 * existe: a prova é e-mail + senha. Trocar por um canal com código muda só
 * este arquivo.
 */
@Injectable()
export class PasswordRecoveryChannel extends RecoveryChannel {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async verify(proof: RecoveryProof): Promise<string | null> {
    const holder = await this.prisma.holder.findUnique({
      where: { email: proof.email.trim().toLowerCase() },
    });
    if (!holder) return null;
    return (await passwordMatches(proof.secret, holder.passwordHash)) ? holder.id : null;
  }
}
