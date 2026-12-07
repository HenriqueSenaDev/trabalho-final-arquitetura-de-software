import { Injectable } from '@nestjs/common';
import { PrismaClient } from '@personal-health/database';
import { randomUUID } from 'node:crypto';
import { AuditTrail } from '../acesso-conta/audit-trail';

@Injectable()
export class PrismaAuditTrail extends AuditTrail {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async recordDenied(route: string, at: Date): Promise<void> {
    await this.prisma.auditEntry.create({ data: { id: randomUUID(), route, at } });
  }
}
