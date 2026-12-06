import { TimelineItem, TimelineKind } from './timeline-item';

export interface TimelineFilter {
  kinds?: TimelineKind[];
  from?: Date;
  to?: Date;
}

/** Posição para continuar a leitura: data, tipo e origem desempatam. */
export interface TimelineCursor {
  occurredAt: Date;
  kind: TimelineKind;
  originId: string;
}

/**
 * Porta de leitura da linha do tempo. `upcoming`: depois de `now`, do mais
 * próximo ao mais distante. `past`: até `now`, do mais recente ao mais
 * antigo, a partir do cursor.
 */
export abstract class TimelineQuery {
  abstract page(
    holderId: string,
    filter: TimelineFilter,
    cursor: TimelineCursor | null,
    options: { limit: number; now: Date },
  ): Promise<{ upcoming: TimelineItem[]; past: TimelineItem[] }>;
}
