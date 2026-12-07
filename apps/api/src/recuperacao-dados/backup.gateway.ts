/** Resultado da restauração de um bundle. */
export interface RestoredBundle {
  bundleId: string;
  restoredAt: Date;
  records: number;
  attachments: number;
}

/** Porta: pede ao Serviço de backup e restauração a recuperação de um bundle do titular. */
export abstract class BackupGateway {
  abstract restore(holderId: string, bundleId: string): Promise<RestoredBundle>;
}
