import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { HttpNotificationProvider } from '../../src/adaptador-notificacoes/http-notification-provider';
import { RejectedDeliveryError } from '../../src/disparador/notification-provider';

const TOKEN = 'ExponentPushToken[abc123]';
const realFetch = globalThis.fetch;
let calls: { url: string; init: RequestInit }[] = [];

function respond(status: number, body: unknown) {
  calls = [];
  globalThis.fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  }) as typeof fetch;
}

afterEach(() => {
  globalThis.fetch = realFetch;
});

const provider = () => new HttpNotificationProvider('https://push.example/send', 'segredo', 5);
const request = (destinations: string[]) => ({ key: 'agendamento-1', destinations, message: 'Aviso genérico' });

test('envia uma mensagem genérica por push token, com a chave de idempotência', async () => {
  respond(200, { data: [{ status: 'ok' }] });
  await provider().send(request([TOKEN, 'dev-ios-sessao']));

  const [{ url, init }] = calls;
  assert.equal(url, 'https://push.example/send');
  const headers = init.headers as Record<string, string>;
  assert.equal(headers['Idempotency-Key'], 'agendamento-1');
  assert.equal(headers.Authorization, 'Bearer segredo');
  assert.deepEqual(JSON.parse(String(init.body)), [
    { to: TOKEN, title: 'PersonalHealth', body: 'Aviso genérico', sound: 'default', data: { key: 'agendamento-1' } },
  ]);
});

test('sem aparelho com push token: recusa definitiva, sem chamar o provedor', async () => {
  respond(200, {});
  await assert.rejects(provider().send(request(['dev-android-x'])), RejectedDeliveryError);
  assert.equal(calls.length, 0);
});

test('aparelho desregistrado é recusa definitiva; outros erros tentam de novo', async () => {
  respond(200, { data: [{ status: 'error', details: { error: 'DeviceNotRegistered' } }] });
  await assert.rejects(provider().send(request([TOKEN])), RejectedDeliveryError);

  respond(200, { data: [{ status: 'error', details: { error: 'MessageRateExceeded' } }] });
  await assert.rejects(provider().send(request([TOKEN])), (error) => !(error instanceof RejectedDeliveryError));
});

test('falha do provedor: 5xx tenta de novo, 4xx é recusa', async () => {
  respond(503, {});
  await assert.rejects(provider().send(request([TOKEN])), (error) => !(error instanceof RejectedDeliveryError));
  respond(400, {});
  await assert.rejects(provider().send(request([TOKEN])), RejectedDeliveryError);
});
