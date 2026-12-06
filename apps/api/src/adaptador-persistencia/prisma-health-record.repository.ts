import { Injectable } from '@nestjs/common';
import {
  Attachment as AttachmentRow,
  HealthRecord as HealthRecordRow,
  PrismaClient,
} from '@personal-health/database';
import { ConsultationDetails } from '../historico/consultation-details';
import { HealthRecord } from '../historico/health-record';
import { HealthRecordRepository } from '../historico/health-record.repository';

type Row = HealthRecordRow & { attachments: AttachmentRow[] };

/** Adaptador relacional do Histórico: HealthRecord, ConsultationDetails e anexos. */
@Injectable()
export class PrismaHealthRecordRepository extends HealthRecordRepository {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async create(record: HealthRecord): Promise<void> {
    const { attachments, ...data } = columns(record);
    await this.prisma.healthRecord.create({
      data: { ...data, attachments: { create: attachments } },
    });
  }

  async findByHolderAndId(holderId: string, id: string): Promise<HealthRecord | null> {
    const row = await this.prisma.healthRecord.findFirst({
      where: { id, holderId },
      include: { attachments: { orderBy: { createdAt: 'asc' } } },
    });
    return row ? toDomain(row) : null;
  }

  async findByHolderAndAttachmentId(holderId: string, attachmentId: string): Promise<HealthRecord | null> {
    const row = await this.prisma.healthRecord.findFirst({
      where: { holderId, attachments: { some: { id: attachmentId } } },
      include: { attachments: true },
    });
    return row ? toDomain(row) : null;
  }

  async update(record: HealthRecord): Promise<void> {
    const { attachments: _attachments, id, ...data } = columns(record);
    await this.prisma.healthRecord.update({ where: { id }, data });
  }

  async delete(record: HealthRecord): Promise<void> {
    await this.prisma.healthRecord.delete({ where: { id: record.id } });
  }
}

function columns(record: HealthRecord) {
  const { consultation, ...props } = record.toProps();
  return {
    ...props,
    specialty: consultation?.specialty ?? null,
    returnAt: consultation?.returnAt ?? null,
  };
}

function toDomain(row: Row): HealthRecord {
  const { specialty, returnAt, attachments, ...props } = row;
  return HealthRecord.restore({
    ...props,
    consultation:
      row.kind === 'CONSULTATION' && specialty
        ? ConsultationDetails.create({ specialty, returnAt })
        : null,
    attachments: attachments.map(({ recordId: _recordId, ...attachment }) => attachment),
  });
}
