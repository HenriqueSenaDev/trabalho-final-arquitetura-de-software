import { AuditTrail } from './audit-trail';
import { HolderContext } from './holder-context';
import { SessionRepository } from './session.repository';

/** Resolve a sessão ativa a partir do token. Sessão inválida fica registrada na auditoria. */
export class ResolveSessionUseCase {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly audit: AuditTrail,
  ) {}

  async execute(input: { token: string | null; route: string }, now = new Date()): Promise<HolderContext | null> {
    const context = input.token ? await this.sessions.active(input.token) : null;
    if (!context) {
      await this.audit.recordDenied(input.route, now);
    }
    return context;
  }
}
