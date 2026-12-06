import { createPrismaClient } from '@personal-health/database';
import { ConsoleNotificationProvider } from './adaptador-notificacoes/console-notification-provider';
import { HttpNotificationProvider } from './adaptador-notificacoes/http-notification-provider';
import { ReminderScheduleHandler } from './calculador/reminder-schedule.handler';
import { ReviseReminderScheduleUseCase } from './calculador/revise-reminder-schedule.use-case';
import { readConfiguration } from './configuration';
import { DispatchDueNoticeUseCase } from './disparador/dispatch-due-notice.use-case';
import { NotificationDispatcher } from './disparador/notification-dispatcher';
import { NotificationProvider } from './disparador/notification-provider';
import { ReminderWorkerController } from './entrada-http/reminder-worker.controller';
import { log } from './log';
import { PrismaEligibilityReader } from './persistencia/prisma-eligibility-reader';
import { PrismaReminderScheduleReader } from './persistencia/prisma-reminder-schedule.reader';
import { PrismaScheduledNotificationRepository } from './persistencia/prisma-scheduled-notification.repository';

/**
 * Composição do Processador de eventos e lembretes: liga as portas aos
 * adaptadores, reconcilia a agenda, abre a entrada HTTP e inicia o disparador.
 */
async function main(): Promise<void> {
  const config = readConfiguration();
  const prisma = createPrismaClient();

  const reader = new PrismaReminderScheduleReader(prisma);
  const notifications = new PrismaScheduledNotificationRepository(prisma);
  const provider: NotificationProvider =
    config.provider === 'http'
      ? new HttpNotificationProvider(config.providerUrl, config.providerToken, config.providerTimeoutSeconds)
      : new ConsoleNotificationProvider();

  const handler = new ReminderScheduleHandler(new ReviseReminderScheduleUseCase(reader, notifications), reader);
  const dispatcher = new NotificationDispatcher(
    new DispatchDueNoticeUseCase(notifications, new PrismaEligibilityReader(prisma), provider, config),
    config.dispatchIntervalMs,
    config.batch,
  );

  await handler.reconcile();
  const server = new ReminderWorkerController(handler).listen(config.port, config.host);
  dispatcher.start();

  const shutdown = () => {
    log.info('Encerrando o worker');
    dispatcher.stop();
    server.close(() => void prisma.$disconnect());
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error: unknown) => {
  log.error('Worker não iniciou', { error: String(error) });
  process.exitCode = 1;
});
