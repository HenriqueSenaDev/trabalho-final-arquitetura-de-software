import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { HORIZON_DAYS, ReminderSchedule } from '../../src/agendamento-generico/reminder-schedule';

const NOW = new Date('2026-12-06T12:00:00Z');
const hours = (h: number) => new Date(NOW.getTime() + h * 3600_000);

describe('ReminderSchedule', () => {
  it('único: um horário, só se ainda estiver no futuro', () => {
    assert.deepEqual(ReminderSchedule.from({ startsAt: hours(2), frequency: 'SINGLE', intervalMinutes: null, endsAt: null }).occurrencesAfter(NOW), [hours(2)]);
    assert.deepEqual(ReminderSchedule.from({ startsAt: hours(-2), frequency: 'SINGLE', intervalMinutes: null, endsAt: null }).occurrencesAfter(NOW), []);
  });

  it('periódico já começado: segue alinhado ao início e para antes do término', () => {
    const schedule = ReminderSchedule.from({ startsAt: hours(-10), frequency: 'PERIODIC', intervalMinutes: 8 * 60, endsAt: hours(22) });
    // início −10h, doses a cada 8h: −2h (passou), +6h, +14h, +22h (= término, fica de fora)
    assert.deepEqual(schedule.occurrencesAfter(NOW), [hours(6), hours(14)]);
  });

  it('periódico sem término fica dentro do horizonte', () => {
    const times = ReminderSchedule.from({ startsAt: hours(1), frequency: 'PERIODIC', intervalMinutes: 24 * 60, endsAt: null }).occurrencesAfter(NOW);
    assert.equal(times.length, HORIZON_DAYS);
    assert.deepEqual(times[0], hours(1));
  });
});
