import { HolderContext, Session } from './holder-context';

/** Porta: sessões por aparelho. Revogar a sessão também revoga o destino dos avisos. */
export abstract class SessionRepository {
  abstract active(token: string): Promise<HolderContext | null>;
  abstract revokeDevice(holderId: string, deviceId: string): Promise<boolean>;
  abstract open(holderId: string, deviceId: string): Promise<Session>;
}
