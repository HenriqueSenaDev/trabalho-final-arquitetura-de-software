import { ReminderChangedEvent } from '@personal-health/contracts';
import { AuditTrail } from '../../src/acesso-conta/audit-trail';
import { HolderContext, Session } from '../../src/acesso-conta/holder-context';
import { RecoveryChannel, RecoveryProof } from '../../src/acesso-conta/recovery-channel';
import { SessionRepository } from '../../src/acesso-conta/session.repository';
import { ReminderWorkerGateway } from '../../src/comunicacao-worker/reminder-worker.gateway';
import { AttachmentStorage, SignedUrl, VerifiedObject } from '../../src/historico/attachment-storage';
import { HealthRecord } from '../../src/historico/health-record';
import { HealthRecordRepository } from '../../src/historico/health-record.repository';
import { Treatment } from '../../src/historico/treatment';
import { TreatmentRepository } from '../../src/historico/treatment.repository';
import { CancelReminderUseCase } from '../../src/lembretes/cancel-reminder.use-case';
import { ListRemindersUseCase } from '../../src/lembretes/list-reminders.use-case';
import { Reminder } from '../../src/lembretes/reminder';
import { ReminderRepository } from '../../src/lembretes/reminder.repository';
import { RescheduleReminderUseCase } from '../../src/lembretes/reschedule-reminder.use-case';
import { ScheduleReminderUseCase } from '../../src/lembretes/schedule-reminder.use-case';

/** Adaptadores em memória: os testes exercitam as classes dos diagramas sem banco nem HTTP. */
export class InMemoryHealthRecords extends HealthRecordRepository {
  readonly items = new Map<string, HealthRecord>();
  async create(record: HealthRecord) {
    this.items.set(record.id, HealthRecord.restore(record.toProps()));
  }
  async findByHolderAndId(holderId: string, id: string) {
    const record = this.items.get(id);
    return record?.belongsTo(holderId) ? HealthRecord.restore(record.toProps()) : null;
  }
  async findByHolderAndAttachmentId(holderId: string, attachmentId: string) {
    const record = [...this.items.values()].find(
      (item) => item.belongsTo(holderId) && item.attachments.some((a) => a.id === attachmentId),
    );
    return record ? HealthRecord.restore(record.toProps()) : null;
  }
  async update(record: HealthRecord) {
    await this.create(record);
  }
  async delete(record: HealthRecord) {
    this.items.delete(record.id);
  }
}

export class InMemoryReminders extends ReminderRepository {
  readonly items = new Map<string, Reminder>();
  async save(reminder: Reminder) {
    this.items.set(reminder.id, Reminder.restore(reminder.toProps()));
  }
  private copy(reminder?: Reminder) {
    return reminder ? Reminder.restore(reminder.toProps()) : null;
  }
  async findByHolderAndId(holderId: string, id: string) {
    const reminder = this.items.get(id);
    return reminder?.belongsTo(holderId) ? this.copy(reminder) : null;
  }
  async findByOrigin(holderId: string, originId: string) {
    return this.copy([...this.items.values()].find((r) => r.belongsTo(holderId) && r.toProps().originId === originId));
  }
  async listByHolder(holderId: string, originId?: string) {
    return [...this.items.values()]
      .filter((r) => r.belongsTo(holderId) && (!originId || r.toProps().originId === originId))
      .map((r) => Reminder.restore(r.toProps()));
  }
}

export class InMemoryTreatments extends TreatmentRepository {
  readonly items = new Map<string, Treatment>();
  async save(treatment: Treatment) {
    this.items.set(treatment.id, Treatment.restore(treatment.toProps()));
  }
  async findByHolderAndId(holderId: string, id: string) {
    const treatment = this.items.get(id);
    return treatment?.belongsTo(holderId) ? Treatment.restore(treatment.toProps()) : null;
  }
}

export class RecordedWorker extends ReminderWorkerGateway {
  readonly events: ReminderChangedEvent[] = [];
  async publish(event: ReminderChangedEvent) {
    this.events.push(event);
  }
  get summary() {
    return this.events.map((event) => `${event.action} v${event.version}`);
  }
}

export class FakeStorage extends AttachmentStorage {
  readonly objects = new Map<string, VerifiedObject>();
  readonly removed: string[] = [];
  async createUploadUrl(key: string): Promise<SignedUrl> {
    return { url: `https://storage.test/${key}?upload`, expiresAt: new Date() };
  }
  async inspect(key: string) {
    return this.objects.get(key) ?? null;
  }
  async createDownloadUrl(key: string): Promise<SignedUrl> {
    return { url: `https://storage.test/${key}`, expiresAt: new Date() };
  }
  async remove(keys: string[]) {
    this.removed.push(...keys);
  }
}

export class InMemorySessions extends SessionRepository {
  readonly sessions: (Session & { revoked: boolean })[] = [];
  async active(token: string): Promise<HolderContext | null> {
    const session = this.sessions.find((s) => s.token === token && !s.revoked);
    return session ? { holderId: session.holderId, holderName: session.holderName, deviceId: session.deviceId } : null;
  }
  async revokeDevice(holderId: string, deviceId: string) {
    const active = this.sessions.filter((s) => s.holderId === holderId && s.deviceId === deviceId && !s.revoked);
    active.forEach((s) => (s.revoked = true));
    return active.length > 0;
  }
  async open(holderId: string, deviceId: string): Promise<Session> {
    const session = { token: `token-${this.sessions.length + 1}`, holderId, holderName: 'Ana Souza', deviceId };
    this.sessions.push({ ...session, revoked: false });
    return session;
  }
}

export class FakeRecoveryChannel extends RecoveryChannel {
  async verify(proof: RecoveryProof) {
    return proof.email === 'ana@personalhealth.dev' && proof.secret === 'senha-da-ana' ? ANA : null;
  }
}

export class RecordedAudit extends AuditTrail {
  readonly denied: string[] = [];
  async recordDenied(route: string) {
    this.denied.push(route);
  }
}

export const ANA = '0b6f6c1e-6b1a-4c43-9a51-6f1f0d7a0001';
export const BRUNO = '0b6f6c1e-6b1a-4c43-9a51-6f1f0d7a0002';

/** Lembretes montados como na composição da API. */
export function reminderModule() {
  const reminders = new InMemoryReminders();
  const worker = new RecordedWorker();
  return {
    reminders,
    worker,
    schedule: new ScheduleReminderUseCase(reminders, worker),
    reschedule: new RescheduleReminderUseCase(reminders, worker),
    cancel: new CancelReminderUseCase(reminders, worker),
    list: new ListRemindersUseCase(reminders),
  };
}

export const NOW = new Date('2026-12-06T12:00:00Z');
export const inDays = (days: number, from = NOW) => new Date(from.getTime() + days * 86_400_000);
