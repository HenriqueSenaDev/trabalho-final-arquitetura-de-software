import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DispatchDueNoticeUseCase, GENERIC_MESSAGE } from '../../src/disparador/dispatch-due-notice.use-case';
import { RejectedDeliveryError } from '../../src/disparador/notification-provider';
import { ScheduledNotification } from '../../src/disparador/scheduled-notification';
import { FixedEligibility, hours, Notifications, NOW, Provider } from './em-memoria';

const settings = { batch: 10, reservationSeconds: 60, maxAttempts: 2, retryBaseSeconds: 30 };

function due() {
  const notifications = new Notifications();
  notifications.items = [ScheduledNotification.plan({ reminderId: 'r1', holderId: 'ana', kind: 'CONSULTATION', version: 1 }, hours(-0.1), NOW)];
  return notifications;
}

describe('DispatchDueNoticeUseCase', () => {
  it('envia aviso genérico com chave estável aos aparelhos ativos', async () => {
    const notifications = due();
    const provider = new Provider();
    const use = new DispatchDueNoticeUseCase(notifications, new FixedEligibility({ eligible: true, destinations: ['celular-ana'] }), provider, settings);
    assert.deepEqual(await use.execute(NOW), { reserved: 1, sent: 1 });
    assert.deepEqual(provider.sent, [{ key: notifications.items[0].id, destinations: ['celular-ana'], message: GENERIC_MESSAGE }]);
    assert.equal(notifications.items[0].status, 'SENT');
  });

  it('versão substituída não sai', async () => {
    const notifications = due();
    const provider = new Provider();
    const use = new DispatchDueNoticeUseCase(notifications, new FixedEligibility({ eligible: false, reason: 'Versão 1 substituída pela 2.' }), provider, settings);
    await use.execute(NOW);
    assert.equal(provider.sent.length, 0);
    assert.equal(notifications.items[0].status, 'CANCELLED');
  });

  it('falha passageira tenta de novo e, no limite, fica FAILED; recusa vira FAILED na hora', async () => {
    const notifications = due();
    const provider = new Provider();
    provider.failure = new Error('timeout');
    const use = new DispatchDueNoticeUseCase(notifications, new FixedEligibility({ eligible: true, destinations: ['x'] }), provider, settings);
    await use.execute(NOW);
    assert.equal(notifications.items[0].status, 'PENDING');
    assert.ok(notifications.items[0].toProps().reservedUntil! > NOW);
    await use.execute(hours(1));
    assert.equal(notifications.items[0].status, 'FAILED');

    const rejected = due();
    provider.failure = new RejectedDeliveryError('Provedor respondeu 400');
    await new DispatchDueNoticeUseCase(rejected, new FixedEligibility({ eligible: true, destinations: ['x'] }), provider, settings).execute(NOW);
    assert.equal(rejected.items[0].status, 'FAILED');
  });
});
