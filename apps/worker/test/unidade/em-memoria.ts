import { ReminderConfig, ReminderScheduleReader } from '../../src/calculador/reminder-schedule.reader';
import { Eligibility, EligibilityReader } from '../../src/disparador/eligibility-reader';
import { NotificationProvider, NotificationRequest } from '../../src/disparador/notification-provider';
import { ScheduledNotification } from '../../src/disparador/scheduled-notification';
import { ScheduledNotificationRepository } from '../../src/disparador/scheduled-notification.repository';

export class Reader extends ReminderScheduleReader {
  constructor(public configs: ReminderConfig[] = []) {
    super();
  }
  async current(id: string) {
    return this.configs.find((config) => config.reminderId === id) ?? null;
  }
  async active() {
    return this.configs.filter((config) => config.status === 'ACTIVE');
  }
}

export class Notifications extends ScheduledNotificationRepository {
  items: ScheduledNotification[] = [];
  async replaceFuture(reminderId: string, version: number, planned: ScheduledNotification[], now: Date) {
    const times = planned.map((p) => p.toProps().scheduledFor.getTime());
    let cancelled = 0;
    for (const item of this.items) {
      const p = item.toProps();
      if (p.reminderId === reminderId && p.status === 'PENDING' && (p.version !== version || (p.scheduledFor > now && !times.includes(p.scheduledFor.getTime())))) {
        item.cancel('substituído');
        cancelled += 1;
      }
    }
    const created = planned.filter((p) => !this.items.some((i) => i.reminderId === reminderId && i.version === version && i.toProps().scheduledFor.getTime() === p.toProps().scheduledFor.getTime()));
    this.items.push(...created);
    return { created: created.length, cancelled };
  }
  async cancelPending(reminderId: string, reason: string) {
    const pending = this.items.filter((i) => i.reminderId === reminderId && i.status === 'PENDING');
    pending.forEach((i) => i.cancel(reason));
    return pending.length;
  }
  async reserveDue(now: Date, limit: number) {
    return this.items
      .filter((i) => i.status === 'PENDING' && i.toProps().scheduledFor <= now && (!i.toProps().reservedUntil || i.toProps().reservedUntil! < now))
      .slice(0, limit);
  }
  async save() {}
  get summary() {
    return this.items.map((i) => `v${i.version} ${i.status}`);
  }
}

export class FixedEligibility extends EligibilityReader {
  constructor(public result: Eligibility) {
    super();
  }
  async check(): Promise<Eligibility> {
    return this.result;
  }
}

export class Provider extends NotificationProvider {
  sent: NotificationRequest[] = [];
  failure: Error | null = null;
  async send(request: NotificationRequest) {
    if (this.failure) throw this.failure;
    this.sent.push(request);
  }
}

export const NOW = new Date('2026-12-06T12:00:00Z');
export const hours = (h: number) => new Date(NOW.getTime() + h * 3600_000);

export function config(overrides: Partial<ReminderConfig> = {}): ReminderConfig {
  return {
    reminderId: 'r1',
    holderId: 'ana',
    kind: 'CONSULTATION',
    version: 1,
    status: 'ACTIVE',
    startsAt: hours(5),
    frequency: 'SINGLE',
    intervalMinutes: null,
    endsAt: null,
    ...overrides,
  };
}
