import { DomainError } from '../infra/errors';
import { TIMELINE_KINDS, TimelineItem } from './timeline-item';
import { TimelineCursor } from './timeline-query';

export const TIMELINE_PAGE_LIMIT = 50;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Tipo de saída da linha do tempo: os próximos acontecimentos e os passados
 * agrupados por mês (no fuso do aparelho), com até 50 itens e o cursor da
 * página seguinte.
 */
export class TimelinePage {
  private constructor(
    readonly upcoming: TimelineItem[],
    readonly pastByMonth: { month: string; items: TimelineItem[] }[],
    readonly nextCursor: string | null,
  ) {}

  /** `past` vem com um item a mais que o limite: é como se sabe que há página seguinte. */
  static build(upcoming: TimelineItem[], past: TimelineItem[], timezone: string): TimelinePage {
    const page = past.slice(0, TIMELINE_PAGE_LIMIT);
    const monthOf = monthFormatter(timezone);
    const groups: { month: string; items: TimelineItem[] }[] = [];
    for (const item of page) {
      const month = monthOf(item.occurredAt);
      const last = groups.at(-1);
      if (last?.month === month) last.items.push(item);
      else groups.push({ month, items: [item] });
    }
    const last = page.at(-1);
    const nextCursor = past.length > TIMELINE_PAGE_LIMIT && last ? TimelinePage.writeCursor(last) : null;
    return new TimelinePage(upcoming, groups, nextCursor);
  }

  static writeCursor(item: TimelineItem): string {
    const cursor = { occurredAt: item.occurredAt, kind: item.kind, originId: item.originId };
    return Buffer.from(JSON.stringify(cursor)).toString('base64url');
  }

  static readCursor(value: string): TimelineCursor {
    try {
      const raw = JSON.parse(Buffer.from(value, 'base64url').toString()) as Record<string, unknown>;
      const occurredAt = new Date(String(raw.occurredAt));
      const kind = TIMELINE_KINDS.find((item) => item === raw.kind);
      const originId = typeof raw.originId === 'string' && UUID.test(raw.originId) ? raw.originId : null;
      if (Number.isNaN(occurredAt.getTime()) || !kind || !originId) throw new Error('incompleto');
      return { occurredAt, kind, originId };
    } catch {
      throw new DomainError('Cursor de paginação inválido.');
    }
  }
}

function monthFormatter(timezone: string): (date: Date) => string {
  try {
    const format = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit' });
    return (date) => format.format(date);
  } catch {
    throw new DomainError('Fuso horário inválido.');
  }
}
