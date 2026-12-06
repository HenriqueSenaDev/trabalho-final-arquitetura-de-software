import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@personal-health/database';
import { TimelineItem, TimelineKind } from '../linha-do-tempo/timeline-item';
import { TimelineCursor, TimelineFilter, TimelineQuery } from '../linha-do-tempo/timeline-query';

interface Row {
  kind: TimelineKind;
  origin_id: string;
  occurred_at: Date;
  title: string;
  detail: string | null;
}

/**
 * Adaptador de leitura: monta a linha do tempo na hora, direto sobre as
 * tabelas do Histórico e de Indicadores, paginada por data, tipo e origem.
 * Um registro confirmado aparece na próxima leitura.
 */
@Injectable()
export class PrismaTimelineQuery extends TimelineQuery {
  constructor(private readonly prisma: PrismaClient) {
    super();
  }

  async page(
    holderId: string,
    filter: TimelineFilter,
    cursor: TimelineCursor | null,
    options: { limit: number; now: Date },
  ): Promise<{ upcoming: TimelineItem[]; past: TimelineItem[] }> {
    const now = utc(options.now);
    const after = cursor
      ? Prisma.sql`AND (occurred_at, kind, origin_id) < (${utc(cursor.occurredAt)}, ${cursor.kind}, ${cursor.originId}::uuid)`
      : Prisma.empty;
    const [upcoming, past] = await Promise.all([
      cursor
        ? Promise.resolve([])
        : this.read(holderId, filter, Prisma.sql`occurred_at > ${now}`, Prisma.sql`ASC`, options.limit),
      this.read(holderId, filter, Prisma.sql`occurred_at <= ${now} ${after}`, Prisma.sql`DESC`, options.limit),
    ]);
    return { upcoming, past };
  }

  private async read(
    holderId: string,
    filter: TimelineFilter,
    window: Prisma.Sql,
    direction: Prisma.Sql,
    limit: number,
  ): Promise<TimelineItem[]> {
    const holder = Prisma.sql`${holderId}::uuid`;
    const kinds = filter.kinds?.length ? Prisma.sql`AND kind = ANY(${filter.kinds}::text[])` : Prisma.empty;
    const from = filter.from ? Prisma.sql`AND occurred_at >= ${utc(filter.from)}` : Prisma.empty;
    const to = filter.to ? Prisma.sql`AND occurred_at < ${utc(filter.to)}` : Prisma.empty;

    const rows = await this.prisma.$queryRaw<Row[]>`
      WITH timeline AS (
        SELECT kind::text AS kind, id AS origin_id, occurred_at, title, location AS detail
          FROM health_records WHERE holder_id = ${holder}
        UNION ALL
        SELECT 'RETURN', id, return_at, title, professional
          FROM health_records WHERE holder_id = ${holder} AND return_at IS NOT NULL
        UNION ALL
        SELECT 'TREATMENT_START', id, starts_at, name, dosage
          FROM treatments WHERE holder_id = ${holder}
        UNION ALL
        SELECT 'TREATMENT_END', id, ends_at, name, dosage
          FROM treatments WHERE holder_id = ${holder} AND ends_at IS NOT NULL
        UNION ALL
        SELECT 'MEASUREMENT', id, measured_at, type,
               trim(trailing '.' from trim(trailing '0' from value::text)) || ' ' || unit
          FROM indicators WHERE holder_id = ${holder}
      )
      SELECT kind, origin_id, occurred_at, title, detail
        FROM timeline
       WHERE ${window} ${kinds} ${from} ${to}
       ORDER BY occurred_at ${direction}, kind ${direction}, origin_id ${direction}
       LIMIT ${limit}
    `;
    return rows.map((row) => ({
      id: `${row.kind}:${row.origin_id}`,
      originId: row.origin_id,
      kind: row.kind,
      occurredAt: new Date(row.occurred_at),
      title: row.title,
      detail: row.detail,
    }));
  }
}

/** As colunas são `timestamp` em UTC: os instantes entram como texto ISO, independente do fuso da sessão. */
function utc(instant: Date): Prisma.Sql {
  return Prisma.sql`${instant.toISOString()}::timestamp`;
}
