/** Porta: pede ao Serviço de backup e restauração a recuperação de um bundle do titular. */
export abstract class BackupGateway {
  abstract restore(holderId: string, bundleId: string): Promise<{ requestedAt: Date }>;
}
