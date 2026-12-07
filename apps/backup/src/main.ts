import { createPrismaClient } from '@personal-health/database';
import { S3BackupAttachmentStore } from './adaptadores/s3-backup-attachment.store';
import { S3BundleStore } from './adaptadores/s3-bundle.store';
import { S3Bucket } from './adaptadores/s3-client';
import { SqlBackupRecordsStore } from './adaptadores/sql-backup-records.store';
import { BackupCron } from './agendador/backup-cron';
import { readConfiguration } from './configuration';
import { BackupRecoveryController } from './entrada-http/backup-recovery.controller';
import { CreateBundleUseCase } from './gerenciador/create-bundle.use-case';
import { RecoverBundleUseCase } from './gerenciador/recover-bundle.use-case';
import { log } from './log';

/**
 * Composição do Serviço de backup e restauração: liga as portas aos
 * adaptadores, abre a entrada HTTP de recuperação e inicia o agendador.
 */
async function main(): Promise<void> {
  const config = readConfiguration();
  const prisma = createPrismaClient();

  const records = new SqlBackupRecordsStore(prisma);
  const attachments = new S3BackupAttachmentStore(new S3Bucket(config.attachments));
  const bundles = new S3BundleStore(new S3Bucket(config.repository), config.encryptionKey);

  const cron = new BackupCron(new CreateBundleUseCase(records, attachments, bundles), config.intervalMinutes * 60_000);
  const server = new BackupRecoveryController(new RecoverBundleUseCase(records, attachments, bundles), config.token)
    .listen(config.port, config.host);
  if (!config.token) log.warn('BACKUP_SERVICE_TOKEN vazio: a entrada de recuperação aceita qualquer chamada.');
  cron.start(config.runOnStart);

  const shutdown = () => {
    log.info('Encerrando o serviço de backup');
    cron.stop();
    server.close(() => void prisma.$disconnect());
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  log.error('Serviço de backup não iniciou', { error: String(error) });
  process.exitCode = 1;
});
