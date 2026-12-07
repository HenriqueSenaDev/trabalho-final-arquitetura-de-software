import { ListTimelineUseCase } from '../../src/linha-do-tempo/list-timeline.use-case';
import { TimelineItem } from '../../src/linha-do-tempo/timeline-item';
import { TIMELINE_PAGE_LIMIT, TimelinePage } from '../../src/linha-do-tempo/timeline-page';
import { TimelineCursor, TimelineQuery } from '../../src/linha-do-tempo/timeline-query';
import { DomainError } from '../../src/infra/errors';

const item = (occurredAt: string, index = 0): TimelineItem => ({
  id: `CONSULTATION:${index}`,
  originId: `0b6f6c1e-6b1a-4c43-9a51-${String(index).padStart(12, '0')}`,
  kind: 'CONSULTATION',
  occurredAt: new Date(occurredAt),
  title: 'Consulta',
  detail: null,
});

describe('Linha do Tempo', () => {
  it('agrupa o passado por mês no fuso do aparelho', () => {
    // 01/12 01:00 UTC ainda é 30/11 no fuso de Fortaleza (UTC-3).
    const page = TimelinePage.build([], [item('2026-12-02T12:00:00Z', 1), item('2026-12-01T01:00:00Z', 2)], 'America/Fortaleza');
    expect(page.pastByMonth.map((group) => [group.month, group.items.length])).toEqual([['2026-12', 1], ['2026-11', 1]]);
    expect(page.nextCursor).toBeNull();
  });

  it('com mais de 50 itens devolve o cursor, e a página seguinte não repete os próximos', async () => {
    const past = Array.from({ length: TIMELINE_PAGE_LIMIT + 1 }, (_, i) => item(new Date(Date.UTC(2026, 10, 30) - i * 3600_000).toISOString(), i));
    let received: TimelineCursor | null = null;
    const query = new (class extends TimelineQuery {
      async page(_holder: string, _filter: object, cursor: TimelineCursor | null) {
        received = cursor;
        return { upcoming: [item('2027-01-01T00:00:00Z', 99)], past };
      }
    })();
    const useCase = new ListTimelineUseCase(query);
    const first = await useCase.execute({ holderId: 'h', filter: {} });
    expect(first.upcoming).toHaveLength(1);
    expect(first.pastByMonth.flatMap((g) => g.items)).toHaveLength(TIMELINE_PAGE_LIMIT);

    const second = await useCase.execute({ holderId: 'h', filter: {}, cursor: first.nextCursor! });
    expect(second.upcoming).toEqual([]);
    expect(received).toMatchObject({ kind: 'CONSULTATION', originId: past[TIMELINE_PAGE_LIMIT - 1].originId });
  });

  it('cursor adulterado é recusado', () => {
    expect(() => TimelinePage.readCursor('abc')).toThrow(DomainError);
  });
});
