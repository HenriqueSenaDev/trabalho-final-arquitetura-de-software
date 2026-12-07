import { DomainError } from '../infra/errors';

/** Objeto de valor: o que só uma consulta tem. O retorno, quando existe, é depois da consulta. */
export class ConsultationDetails {
  private constructor(
    readonly specialty: string,
    readonly returnAt: Date | null,
  ) {}

  static create(input: { specialty: string; returnAt?: Date | null }): ConsultationDetails {
    const specialty = input.specialty.trim();
    if (!specialty) {
      throw new DomainError('Informe a especialidade da consulta.');
    }
    return new ConsultationDetails(specialty, input.returnAt ?? null);
  }

  validateReturn(occurredAt: Date): void {
    if (this.returnAt && this.returnAt.getTime() <= occurredAt.getTime()) {
      throw new DomainError('O retorno precisa ser depois da consulta.');
    }
  }
}
