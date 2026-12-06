import { randomUUID } from 'node:crypto';
import { DomainError } from '../infra/errors';
import { ConsultationDetails } from './consultation-details';

export type HealthRecordKind = 'CONSULTATION' | 'EXAM';

export const ALLOWED_ATTACHMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
const MAX_ATTACHMENTS = 10;

export interface AttachmentProps {
  id: string;
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: Date;
}

/** Anexo cujo objeto já foi conferido no armazenamento (posse, tamanho e conteúdo). */
export interface VerifiedAttachment {
  storageKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface HealthRecordProps {
  id: string;
  holderId: string;
  kind: HealthRecordKind;
  title: string;
  occurredAt: Date;
  createdAt: Date;
  version: number;
  professional: string | null;
  location: string | null;
  notes: string | null;
  consultation: ConsultationDetails | null;
  attachments: AttachmentProps[];
}

interface CommonFields {
  holderId: string;
  occurredAt: Date;
  professional?: string | null;
  location?: string | null;
  notes?: string | null;
}

export type CreateHealthRecordCommand =
  | (CommonFields & { kind: 'CONSULTATION'; specialty: string; returnAt?: Date | null })
  | (CommonFields & { kind: 'EXAM'; title: string });

/** Campos ausentes ficam como estão; `null` apaga um campo opcional. */
export interface ReviseHealthRecordCommand {
  occurredAt?: Date;
  title?: string;
  specialty?: string;
  returnAt?: Date | null;
  professional?: string | null;
  location?: string | null;
  notes?: string | null;
}

/** Forma pública do registro (sem as chaves do armazenamento). */
export interface HealthRecordView {
  id: string;
  kind: HealthRecordKind;
  title: string;
  occurredAt: Date;
  createdAt: Date;
  version: number;
  professional: string | null;
  location: string | null;
  notes: string | null;
  consultation: { specialty: string; returnAt: Date | null } | null;
  attachments: Omit<AttachmentProps, 'storageKey'>[];
}

/**
 * Agregado HealthRecord: consulta ou exame do titular. A data do
 * acontecimento (occurredAt) e a de registro (createdAt) são campos
 * distintos; cada correção incrementa a versão.
 */
export class HealthRecord {
  private constructor(private props: HealthRecordProps) {}

  static create(command: CreateHealthRecordCommand, now = new Date()): HealthRecord {
    const consultation =
      command.kind === 'CONSULTATION'
        ? ConsultationDetails.create({ specialty: command.specialty, returnAt: command.returnAt })
        : null;
    const title = consultation ? consultation.specialty : (command as { title: string }).title.trim();
    const record = new HealthRecord({
      id: randomUUID(),
      holderId: command.holderId,
      kind: command.kind,
      title,
      occurredAt: command.occurredAt,
      createdAt: now,
      version: 1,
      professional: optional(command.professional),
      location: optional(command.location),
      notes: optional(command.notes),
      consultation,
      attachments: [],
    });
    record.validate();
    return record;
  }

  static restore(props: HealthRecordProps): HealthRecord {
    return new HealthRecord({ ...props, attachments: [...props.attachments] });
  }

  /** Regra de anexo, conferida antes de emitir a URL de envio e de novo ao anexar. */
  static checkAttachment(input: { mimeType: string; sizeBytes: number }): void {
    if (!ALLOWED_ATTACHMENT_TYPES.includes(input.mimeType)) {
      throw new DomainError('O anexo precisa ser PDF, JPEG ou PNG.');
    }
    if (input.sizeBytes <= 0 || input.sizeBytes > MAX_ATTACHMENT_BYTES) {
      throw new DomainError('O anexo precisa ter até 20 MB.');
    }
  }

  attach(verified: VerifiedAttachment, now = new Date()): AttachmentProps {
    if (this.props.kind !== 'EXAM') {
      throw new DomainError('Só exames recebem anexos.');
    }
    if (this.props.attachments.length >= MAX_ATTACHMENTS) {
      throw new DomainError(`Um exame aceita até ${MAX_ATTACHMENTS} anexos.`);
    }
    HealthRecord.checkAttachment(verified);
    const attachment: AttachmentProps = { id: randomUUID(), ...verified, createdAt: now };
    this.props.attachments.push(attachment);
    return attachment;
  }

  /** Correção: mantém identidade, titular e data de registro; a nova data reposiciona o item na linha do tempo. */
  revise(command: ReviseHealthRecordCommand): void {
    const next = { ...this.props };
    if (command.occurredAt !== undefined) next.occurredAt = command.occurredAt;
    if (command.professional !== undefined) next.professional = optional(command.professional);
    if (command.location !== undefined) next.location = optional(command.location);
    if (command.notes !== undefined) next.notes = optional(command.notes);
    if (next.consultation) {
      const consultation = ConsultationDetails.create({
        specialty: command.specialty ?? next.consultation.specialty,
        returnAt: command.returnAt !== undefined ? command.returnAt : next.consultation.returnAt,
      });
      next.consultation = consultation;
      next.title = consultation.specialty;
    } else if (command.title !== undefined) {
      next.title = command.title.trim();
    }
    next.version += 1;
    const previous = this.props;
    this.props = next;
    try {
      this.validate();
    } catch (error) {
      this.props = previous;
      throw error;
    }
  }

  belongsTo(holderId: string): boolean {
    return this.props.holderId === holderId;
  }

  get id(): string {
    return this.props.id;
  }

  get holderId(): string {
    return this.props.holderId;
  }

  get kind(): HealthRecordKind {
    return this.props.kind;
  }

  get title(): string {
    return this.props.title;
  }

  get occurredAt(): Date {
    return this.props.occurredAt;
  }

  get attachments(): AttachmentProps[] {
    return [...this.props.attachments];
  }

  toProps(): HealthRecordProps {
    return { ...this.props, attachments: [...this.props.attachments] };
  }

  toView(): HealthRecordView {
    const { holderId: _holderId, consultation, attachments, ...rest } = this.props;
    return {
      ...rest,
      consultation: consultation
        ? { specialty: consultation.specialty, returnAt: consultation.returnAt }
        : null,
      attachments: attachments.map(({ storageKey: _key, ...attachment }) => attachment),
    };
  }

  private validate(): void {
    if (!this.props.title) {
      throw new DomainError('Informe o nome do exame.');
    }
    if (Number.isNaN(this.props.occurredAt.getTime())) {
      throw new DomainError('Informe a data do registro.');
    }
    this.props.consultation?.validateReturn(this.props.occurredAt);
  }
}

function optional(value: string | null | undefined): string | null {
  const text = value?.trim();
  return text ? text : null;
}
