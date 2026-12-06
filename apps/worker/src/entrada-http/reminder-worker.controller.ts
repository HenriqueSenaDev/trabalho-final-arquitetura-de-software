import { REMINDER_EVENTS_PATH, ReminderChangedEvent } from '@personal-health/contracts';
import { createServer, IncomingMessage, Server, ServerResponse } from 'node:http';
import { ReminderScheduleHandler } from '../calculador/reminder-schedule.handler';
import { log } from '../log';

const ACTIONS = ['SCHEDULED', 'RESCHEDULED', 'CANCELLED'];
const MAX_BODY_BYTES = 16 * 1024;

/**
 * Controlador HTTP do worker: recebe os eventos de alteração enviados pela
 * Core API e encaminha cada um ao ReminderScheduleHandler.
 */
export class ReminderWorkerController {
  constructor(private readonly handler: ReminderScheduleHandler) {}

  listen(port: number, host: string): Server {
    const server = createServer((request, response) => void this.route(request, response));
    server.listen(port, host, () => log.info('Worker recebendo eventos', { url: `http://${host}:${port}${REMINDER_EVENTS_PATH}` }));
    return server;
  }

  private async route(request: IncomingMessage, response: ServerResponse): Promise<void> {
    if (request.method !== 'POST' || request.url !== REMINDER_EVENTS_PATH) {
      return reply(response, 404, { message: 'Rota inexistente.' });
    }
    try {
      const event = parse(await readBody(request));
      if (!event) {
        return reply(response, 400, { message: 'Evento de lembrete inválido.' });
      }
      const result = await this.handler.handle(event);
      return reply(response, 202, { result });
    } catch (error) {
      log.error('Falha ao processar evento', { error: String(error) });
      return reply(response, 500, { message: 'Falha ao processar o evento.' });
    }
  }
}

function parse(body: string): ReminderChangedEvent | null {
  try {
    const event = JSON.parse(body) as Partial<ReminderChangedEvent>;
    const valid =
      typeof event.reminderId === 'string' &&
      typeof event.holderId === 'string' &&
      Number.isInteger(event.version) &&
      typeof event.action === 'string' &&
      ACTIONS.includes(event.action);
    return valid ? (event as ReminderChangedEvent) : null;
  } catch {
    return null;
  }
}

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString();
      if (body.length > MAX_BODY_BYTES) {
        reject(new Error('Corpo grande demais.'));
        request.destroy();
      }
    });
    request.on('end', () => resolve(body));
    request.on('error', reject);
  });
}

function reply(response: ServerResponse, status: number, body: unknown): void {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
}
