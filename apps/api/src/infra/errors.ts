/**
 * Erros que as classes dos diagramas lançam. Não aparecem no C4: a Entrada
 * HTTP só os traduz para status (DomainErrorFilter).
 */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

/** Recurso inexistente ou de outro titular: a mesma resposta nos dois casos. */
export class NotFoundError extends DomainError {
  constructor(resource: string) {
    super(`${resource} não encontrado.`);
  }
}

export class AccessDeniedError extends DomainError {}

export class ServiceUnavailableError extends DomainError {}
