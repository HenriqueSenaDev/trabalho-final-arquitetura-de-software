import { Prisma, PrismaClient } from '@personal-health/database';
import { BackupRecordsStore } from '../gerenciador/backup-records.store';
import { HolderRecords } from '../gerenciador/bundle';

const iso = (date: Date) => date.toISOString();
const isoOrNull = (date: Date | null) => (date ? date.toISOString() : null);
const dateOrNull = (value: string | null) => (value ? new Date(value) : null);

/**
 * Leitura e restauração dos registros no Banco relacional. Entram no bundle
 * os dados do histórico (consultas, exames e seus anexos, tratamentos e
 * medições). Sessões, auditoria, lembretes e agendamentos são operacionais e
 * ficam de fora.
 */
export class SqlBackupRecordsStore extends BackupRecordsStore {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async holders(): Promise<string[]> {
    const rows = await this.prisma.holder.findMany({ select: { id: true }, orderBy: { createdAt: 'asc' } });
    return rows.map((row) => row.id);
  }

  async read(holderId: string): Promise<HolderRecords> {
    // Leitura numa única transação: a cópia é coerente mesmo com escrita concorrente.
    const [healthRecords, treatments, indicators] = await this.prisma.$transaction(
      [
        this.prisma.healthRecord.findMany({ where: { holderId }, include: { attachments: true }, orderBy: { occurredAt: 'asc' } }),
        this.prisma.treatment.findMany({ where: { holderId }, orderBy: { startsAt: 'asc' } }),
        this.prisma.indicator.findMany({ where: { holderId }, orderBy: { measuredAt: 'asc' } }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    return {
      healthRecords: healthRecords.map((record) => ({
        id: record.id,
        kind: record.kind,
        title: record.title,
        occurredAt: iso(record.occurredAt),
        createdAt: iso(record.createdAt),
        version: record.version,
        professional: record.professional,
        location: record.location,
        notes: record.notes,
        specialty: record.specialty,
        returnAt: isoOrNull(record.returnAt),
        attachments: record.attachments.map((attachment) => ({
          id: attachment.id,
          recordId: attachment.recordId,
          storageKey: attachment.storageKey,
          fileName: attachment.fileName,
          mimeType: attachment.mimeType,
          sizeBytes: attachment.sizeBytes,
          createdAt: iso(attachment.createdAt),
        })),
      })),
      treatments: treatments.map((treatment) => ({
        id: treatment.id,
        name: treatment.name,
        dosage: treatment.dosage,
        intervalMinutes: treatment.intervalMinutes,
        startsAt: iso(treatment.startsAt),
        endsAt: isoOrNull(treatment.endsAt),
        version: treatment.version,
        createdAt: iso(treatment.createdAt),
      })),
      indicators: indicators.map((indicator) => ({
        id: indicator.id,
        type: indicator.type,
        value: indicator.value.toString(),
        unit: indicator.unit,
        measuredAt: iso(indicator.measuredAt),
        createdAt: iso(indicator.createdAt),
      })),
    };
  }

  async restore(holderId: string, records: HolderRecords): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Os anexos saem junto com os registros (onDelete: Cascade).
      await tx.healthRecord.deleteMany({ where: { holderId } });
      await tx.treatment.deleteMany({ where: { holderId } });
      await tx.indicator.deleteMany({ where: { holderId } });

      await tx.healthRecord.createMany({
        data: records.healthRecords.map(({ attachments: _attachments, ...record }) => ({
          ...record,
          holderId,
          occurredAt: new Date(record.occurredAt),
          createdAt: new Date(record.createdAt),
          returnAt: dateOrNull(record.returnAt),
        })),
      });
      await tx.attachment.createMany({
        data: records.healthRecords.flatMap((record) =>
          record.attachments.map((attachment) => ({ ...attachment, createdAt: new Date(attachment.createdAt) })),
        ),
      });
      await tx.treatment.createMany({
        data: records.treatments.map((treatment) => ({
          ...treatment,
          holderId,
          startsAt: new Date(treatment.startsAt),
          endsAt: dateOrNull(treatment.endsAt),
          createdAt: new Date(treatment.createdAt),
        })),
      });
      await tx.indicator.createMany({
        data: records.indicators.map((indicator) => ({
          ...indicator,
          holderId,
          value: new Prisma.Decimal(indicator.value),
          measuredAt: new Date(indicator.measuredAt),
          createdAt: new Date(indicator.createdAt),
        })),
      });
    });
  }
}
