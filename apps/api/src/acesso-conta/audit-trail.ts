/** Porta: auditoria de acessos negados. Guarda só a rota e o instante, nunca conteúdo clínico. */
export abstract class AuditTrail {
  abstract recordDenied(route: string, at: Date): Promise<void>;
}
