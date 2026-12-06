import { DomainError } from '../../src/infra/errors';
import { Reminder } from '../../src/lembretes/reminder';
import { ANA, inDays, NOW, reminderModule } from './em-memoria';

describe('Lembretes', () => {
  it('cada alteração gera uma versão nova e um evento para o worker', async () => {
    const m = reminderModule();
    const created = await m.schedule.execute(
      { holderId: ANA, kind: 'GENERIC', title: 'Medir pressão', startsAt: inDays(1), frequency: 'SINGLE' },
      NOW,
    );
    await m.reschedule.execute({ holderId: ANA, reminderId: created.id, startsAt: inDays(2) }, NOW);
    await m.cancel.execute({ holderId: ANA, reminderId: created.id }, NOW);
    expect(m.worker.summary).toEqual(['SCHEDULED v1', 'RESCHEDULED v2', 'CANCELLED v3']);
    expect(m.worker.events[2].schedule).toBeUndefined();
    await expect(m.cancel.execute({ holderId: ANA, reminderId: created.id }, NOW)).rejects.toThrow(DomainError);
  });

  it('com origem, agendar de novo reconfigura o mesmo lembrete', async () => {
    const m = reminderModule();
    const input = { holderId: ANA, originId: 'c0ffee00-0000-4000-8000-000000000001', kind: 'CONSULTATION' as const, title: 'Cardiologia', frequency: 'SINGLE' as const };
    const first = await m.schedule.execute({ ...input, startsAt: inDays(1) }, NOW);
    const second = await m.schedule.execute({ ...input, startsAt: inDays(2) }, NOW);
    expect(second.id).toBe(first.id);
    expect(second.version).toBe(2);
    expect(m.reminders.items.size).toBe(1);
  });

  it('valida lembretes únicos e periódicos', () => {
    const base = { holderId: ANA, kind: 'GENERIC' as const, title: 'X' };
    expect(() => Reminder.schedule({ ...base, startsAt: inDays(-1), frequency: 'SINGLE' }, NOW)).toThrow('futuro');
    expect(() => Reminder.schedule({ ...base, startsAt: NOW, frequency: 'PERIODIC', intervalMinutes: 10 }, NOW)).toThrow('15 minutos');
    expect(() =>
      Reminder.schedule({ ...base, startsAt: inDays(-3), frequency: 'PERIODIC', intervalMinutes: 60, endsAt: inDays(-1) }, NOW),
    ).toThrow('término');
    const periodic = Reminder.schedule({ ...base, startsAt: inDays(-3), frequency: 'PERIODIC', intervalMinutes: 60 }, NOW);
    expect(periodic.toEvent('SCHEDULED').schedule).toMatchObject({ frequency: 'PERIODIC', intervalMinutes: 60, endsAt: null });
  });
});
