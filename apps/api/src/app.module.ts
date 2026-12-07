import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { AuditTrail } from './acesso-conta/audit-trail';
import { RecoverAccessUseCase } from './acesso-conta/recover-access.use-case';
import { RecoveryChannel } from './acesso-conta/recovery-channel';
import { ResolveSessionUseCase } from './acesso-conta/resolve-session.use-case';
import { RevokeDeviceUseCase } from './acesso-conta/revoke-device.use-case';
import { SessionRepository } from './acesso-conta/session.repository';
import { S3AttachmentStorage } from './adaptador-anexos/s3-attachment-storage';
import { PrismaHealthRecordRepository } from './adaptador-persistencia/prisma-health-record.repository';
import { PrismaIndicatorRepository } from './adaptador-persistencia/prisma-indicator.repository';
import { PrismaTreatmentRepository } from './adaptador-persistencia/prisma-treatment.repository';
import { PasswordRecoveryChannel } from './canal-recuperacao/password-recovery-channel';
import { HttpReminderWorkerGateway } from './comunicacao-worker/http-reminder-worker.gateway';
import { ReminderWorkerGateway } from './comunicacao-worker/reminder-worker.gateway';
import { DomainErrorFilter } from './entrada-http/domain-error.filter';
import { HealthRecordsController } from './entrada-http/health-records.controller';
import { HoldersController } from './entrada-http/holders.controller';
import { IndicatorsController } from './entrada-http/indicators.controller';
import { RemindersController } from './entrada-http/reminders.controller';
import { SessionGuard } from './entrada-http/session.guard';
import { TimelineController } from './entrada-http/timeline.controller';
import { AttachmentStorage } from './historico/attachment-storage';
import { CreateHealthRecordUseCase } from './historico/create-health-record.use-case';
import { DeleteHealthRecordUseCase } from './historico/delete-health-record.use-case';
import { FinalizeExamUseCase } from './historico/finalize-exam.use-case';
import { GetHealthRecordUseCase } from './historico/get-health-record.use-case';
import { HealthRecordRepository } from './historico/health-record.repository';
import { OpenAttachmentUseCase } from './historico/open-attachment.use-case';
import { RequestAttachmentUploadUseCase } from './historico/request-attachment-upload.use-case';
import { SaveTreatmentUseCase } from './historico/save-treatment.use-case';
import { TreatmentRepository } from './historico/treatment.repository';
import { UpdateHealthRecordUseCase } from './historico/update-health-record.use-case';
import { IndicatorRepository } from './indicadores/indicator.repository';
import { ListIndicatorsUseCase } from './indicadores/list-indicators.use-case';
import { RecordIndicatorUseCase } from './indicadores/record-indicator.use-case';
import { DatabaseModule } from './infra/database.module';
import { PrismaTimelineQuery } from './leitura-historico/prisma-timeline-query';
import { CancelReminderUseCase } from './lembretes/cancel-reminder.use-case';
import { ListRemindersUseCase } from './lembretes/list-reminders.use-case';
import { ReminderRepository } from './lembretes/reminder.repository';
import { RescheduleReminderUseCase } from './lembretes/reschedule-reminder.use-case';
import { ScheduleReminderUseCase } from './lembretes/schedule-reminder.use-case';
import { ListTimelineUseCase } from './linha-do-tempo/list-timeline.use-case';
import { TimelineQuery } from './linha-do-tempo/timeline-query';
import { PrismaAuditTrail } from './persistencia-sessoes/prisma-audit-trail';
import { PrismaSessionRepository } from './persistencia-sessoes/prisma-session.repository';
import { PrismaReminderRepository } from './persistencia-lembretes/prisma-reminder.repository';
import { BackupGateway } from './recuperacao-dados/backup.gateway';
import { HttpBackupGateway } from './recuperacao-dados/http-backup.gateway';
import { RecoveryController } from './recuperacao-dados/recovery.controller';
import { RestoreBundleUseCase } from './recuperacao-dados/restore-bundle.use-case';

/** Atalho para montar um caso de uso (classe pura) a partir das portas que ele recebe. */
function useCase<T>(type: new (...args: never[]) => T, inject: unknown[]) {
  return {
    provide: type,
    inject: inject as never[],
    useFactory: (...deps: never[]) => new type(...deps),
  };
}

const env = (name: string, fallback = '') => process.env[name] ?? fallback;

/**
 * Composição da Core API: liga cada porta ao adaptador que a implementa
 * (as setas pontilhadas "implementa" dos diagramas C4) e monta os casos de
 * uso, que são classes sem framework.
 */
@Module({
  imports: [DatabaseModule],
  controllers: [
    HoldersController,
    HealthRecordsController,
    TimelineController,
    IndicatorsController,
    RemindersController,
    RecoveryController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_FILTER, useClass: DomainErrorFilter },

    // Acesso à Conta
    { provide: SessionRepository, useClass: PrismaSessionRepository },
    { provide: AuditTrail, useClass: PrismaAuditTrail },
    { provide: RecoveryChannel, useClass: PasswordRecoveryChannel },
    useCase(ResolveSessionUseCase, [SessionRepository, AuditTrail]),
    useCase(RecoverAccessUseCase, [RecoveryChannel, SessionRepository]),
    useCase(RevokeDeviceUseCase, [SessionRepository]),

    // Lembretes e comunicação com o worker
    { provide: ReminderRepository, useClass: PrismaReminderRepository },
    {
      provide: ReminderWorkerGateway,
      useFactory: () => new HttpReminderWorkerGateway(env('REMINDER_WORKER_URL')),
    },
    useCase(ScheduleReminderUseCase, [ReminderRepository, ReminderWorkerGateway]),
    useCase(RescheduleReminderUseCase, [ReminderRepository, ReminderWorkerGateway]),
    useCase(CancelReminderUseCase, [ReminderRepository, ReminderWorkerGateway]),
    useCase(ListRemindersUseCase, [ReminderRepository]),

    // Histórico
    { provide: HealthRecordRepository, useClass: PrismaHealthRecordRepository },
    { provide: TreatmentRepository, useClass: PrismaTreatmentRepository },
    {
      provide: AttachmentStorage,
      useFactory: () =>
        new S3AttachmentStorage({
          endpoint: env('STORAGE_ENDPOINT'),
          region: env('STORAGE_REGION', 'us-east-1'),
          bucket: env('STORAGE_BUCKET', 'personalhealth-attachments'),
          accessKeyId: env('STORAGE_ACCESS_KEY'),
          secretAccessKey: env('STORAGE_SECRET_KEY'),
          urlTtlSeconds: Number(env('STORAGE_URL_TTL_SECONDS', '300')),
        }),
    },
    useCase(CreateHealthRecordUseCase, [HealthRecordRepository, ScheduleReminderUseCase]),
    useCase(GetHealthRecordUseCase, [HealthRecordRepository]),
    useCase(UpdateHealthRecordUseCase, [
      HealthRecordRepository,
      ScheduleReminderUseCase,
      RescheduleReminderUseCase,
      CancelReminderUseCase,
      ListRemindersUseCase,
    ]),
    useCase(DeleteHealthRecordUseCase, [HealthRecordRepository, AttachmentStorage, CancelReminderUseCase]),
    useCase(RequestAttachmentUploadUseCase, [AttachmentStorage]),
    useCase(FinalizeExamUseCase, [AttachmentStorage, HealthRecordRepository]),
    useCase(OpenAttachmentUseCase, [HealthRecordRepository, AttachmentStorage]),
    useCase(SaveTreatmentUseCase, [TreatmentRepository, ScheduleReminderUseCase, CancelReminderUseCase]),

    // Indicadores
    { provide: IndicatorRepository, useClass: PrismaIndicatorRepository },
    useCase(RecordIndicatorUseCase, [IndicatorRepository]),
    useCase(ListIndicatorsUseCase, [IndicatorRepository]),

    // Linha do Tempo
    { provide: TimelineQuery, useClass: PrismaTimelineQuery },
    useCase(ListTimelineUseCase, [TimelineQuery]),

    // Recuperação de dados
    { provide: BackupGateway, useFactory: () => new HttpBackupGateway(env('BACKUP_SERVICE_URL'), env('BACKUP_SERVICE_TOKEN')) },
    useCase(RestoreBundleUseCase, [BackupGateway]),
  ],
})
export class AppModule {}
