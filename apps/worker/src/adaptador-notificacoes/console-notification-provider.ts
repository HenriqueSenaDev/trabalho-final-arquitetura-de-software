import { log } from '../log';
import { NotificationProvider, NotificationRequest } from '../disparador/notification-provider';

/** Provedor de desenvolvimento: o "envio" termina no log do worker. */
export class ConsoleNotificationProvider extends NotificationProvider {
  async send(request: NotificationRequest): Promise<void> {
    log.info('Aviso enviado (console)', {
      key: request.key,
      destinations: request.destinations,
      text: request.message,
    });
  }
}
