/**
 * Contrato entre a Core API (Recuperação de dados · HttpBackupGateway) e o
 * Serviço de backup e restauração (Entrada HTTP de recuperação ·
 * BackupRecoveryController). C2: "Solicita a recuperação do bundle do
 * titular" — HTTPS / JSON.
 */
export const BACKUP_RECOVERIES_PATH = '/recoveries';

export interface RestoreBundleRequest {
  holderId: string;
  bundleId: string;
}

export interface RestoreBundleResponse {
  bundleId: string;
  restoredAt: string;
  records: number;
  attachments: number;
}
