import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@personal-health/database';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { HolderContext, Session } from '../acesso-conta/holder-context';
import { SessionRepository } from '../acesso-conta/session.repository';

/** Adaptador relacional das sessões. O banco guarda só o hash do token. */
@Injectable()
export class PrismaSessionRepository extends SessionRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async active(token: string): Promise<HolderContext | null> {
    const session = await this.prisma.session.findFirst({
      where: { tokenHash: hash(token), revokedAt: null },
      include: { holder: true },
    });
    return session
      ? { holderId: session.holderId, holderName: session.holder.name, deviceId: session.deviceId }
      : null;
  }

  async revokeDevice(holderId: string, deviceId: string): Promise<boolean> {
    const { count } = await this.prisma.session.updateMany({
      where: { holderId, deviceId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count > 0;
  }

  /** Uma sessão por aparelho: abrir de novo no mesmo aparelho encerra a anterior. */
  async open(holderId: string, deviceId: string): Promise<Session> {
    const token = randomBytes(32).toString('base64url');
    const [, , holder] = await this.prisma.$transaction([
      this.prisma.session.updateMany({
        where: { holderId, deviceId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.session.create({
        data: { id: randomUUID(), holderId, deviceId, tokenHash: hash(token) },
      }),
      this.prisma.holder.findUniqueOrThrow({ where: { id: holderId } }),
    ]);
    return { token, holderId, holderName: holder.name, deviceId };
  }
}

function hash(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
