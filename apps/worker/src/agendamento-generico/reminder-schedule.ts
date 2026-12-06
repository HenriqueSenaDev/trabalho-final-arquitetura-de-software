import { ReminderFrequency } from '@personal-health/contracts';

/** Até onde a agenda periódica é calculada de cada vez. */
export const HORIZON_DAYS = 60;
export const MAX_OCCURRENCES = 500;

export interface ScheduleConfig {
  startsAt: Date;
  frequency: ReminderFrequency;
  intervalMinutes: number | null;
  endsAt: Date | null;
}

/**
 * Objeto de valor: define avisos únicos ou periódicos por instante inicial,
 * intervalo e término opcional, e calcula os horários a agendar.
 */
export class ReminderSchedule {
  private constructor(private readonly config: ScheduleConfig) {}

  static from(config: ScheduleConfig): ReminderSchedule {
    if (config.frequency === 'PERIODIC' && !(config.intervalMinutes && config.intervalMinutes > 0)) {
      throw new Error('Lembrete periódico sem intervalo.');
    }
    return new ReminderSchedule({ ...config });
  }

  /**
   * Horários depois de `now`. Periódico: alinhados ao início (início + n ×
   * intervalo), antes do término e dentro do horizonte.
   */
  occurrencesAfter(now: Date): Date[] {
    const { startsAt, frequency, intervalMinutes, endsAt } = this.config;
    if (frequency === 'SINGLE') {
      return startsAt.getTime() > now.getTime() ? [startsAt] : [];
    }

    const step = intervalMinutes! * 60_000;
    const horizon = now.getTime() + HORIZON_DAYS * 86_400_000;
    const limit = Math.min(endsAt ? endsAt.getTime() : Infinity, horizon);
    const elapsed = now.getTime() - startsAt.getTime();
    const first = elapsed < 0 ? 0 : Math.floor(elapsed / step) + 1;

    const times: Date[] = [];
    for (let n = first; times.length < MAX_OCCURRENCES; n += 1) {
      const time = startsAt.getTime() + n * step;
      if (time >= limit) break;
      times.push(new Date(time));
    }
    return times;
  }
}
