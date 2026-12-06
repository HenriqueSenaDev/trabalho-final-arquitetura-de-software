import { NotFoundError } from '../infra/errors';
import { HealthRecordView } from './health-record';
import { HealthRecordRepository } from './health-record.repository';

/** Detalhe de um registro do titular. De outro titular, responde como inexistente. */
export class GetHealthRecordUseCase {
  constructor(private readonly records: HealthRecordRepository) {}

  async execute(input: { holderId: string; id: string }): Promise<HealthRecordView> {
    const record = await this.records.findByHolderAndId(input.holderId, input.id);
    if (!record) throw new NotFoundError('Registro');
    return record.toView();
  }
}
