import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ReviseReminderScheduleUseCase } from '../../src/calculador/revise-reminder-schedule.use-case';
import { config, hours, Notifications, NOW, Reader } from './em-memoria';

describe('ReviseReminderScheduleUseCase', () => {
  it('reagendar troca o agendamento da versão anterior pelo da nova', async () => {
    const reader = new Reader([config()]);
    const notifications = new Notifications();
    const revise = new ReviseReminderScheduleUseCase(reader, notifications);

    assert.equal(await revise.execute({ reminderId: 'r1', version: 1 }, NOW), 'scheduled');
    reader.configs = [config({ version: 2, startsAt: hours(8) })];
    assert.equal(await revise.execute({ reminderId: 'r1', version: 2 }, NOW), 'scheduled');
    assert.deepEqual(notifications.summary, ['v1 CANCELLED', 'v2 PENDING']);
  });

  it('evento de versão antiga é descartado', async () => {
    const notifications = new Notifications();
    const revise = new ReviseReminderScheduleUseCase(new Reader([config({ version: 3 })]), notifications);
    assert.equal(await revise.execute({ reminderId: 'r1', version: 2 }, NOW), 'stale');
    assert.deepEqual(notifications.summary, []);
  });

  it('lembrete cancelado cancela os pendentes', async () => {
    const reader = new Reader([config()]);
    const notifications = new Notifications();
    const revise = new ReviseReminderScheduleUseCase(reader, notifications);
    await revise.execute({ reminderId: 'r1', version: 1 }, NOW);
    reader.configs = [config({ version: 2, status: 'CANCELLED' })];
    assert.equal(await revise.execute({ reminderId: 'r1', version: 2 }, NOW), 'cancelled');
    assert.deepEqual(notifications.summary, ['v1 CANCELLED']);
  });

  it('reconciliar de novo não duplica nem cancela um aviso vencido ainda não enviado', async () => {
    const reader = new Reader([config({ startsAt: hours(1) })]);
    const notifications = new Notifications();
    const revise = new ReviseReminderScheduleUseCase(reader, notifications);
    await revise.execute({ reminderId: 'r1', version: 1 }, NOW);
    await revise.execute({ reminderId: 'r1', version: 1 }, hours(2)); // worker reinicia depois do horário
    assert.deepEqual(notifications.summary, ['v1 PENDING']);
  });
});
