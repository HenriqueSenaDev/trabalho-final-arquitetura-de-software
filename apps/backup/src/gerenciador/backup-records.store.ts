import { HolderRecords } from './bundle';

/** Porta: leitura e restauração dos registros estruturados de um titular. */
export abstract class BackupRecordsStore {
  /** Titulares com conta, para a geração periódica. */
  abstract holders(): Promise<string[]>;
  abstract read(holderId: string): Promise<HolderRecords>;
  /** Substitui, numa transação, os registros atuais do titular pelos do bundle. */
  abstract restore(holderId: string, records: HolderRecords): Promise<void>;
}
