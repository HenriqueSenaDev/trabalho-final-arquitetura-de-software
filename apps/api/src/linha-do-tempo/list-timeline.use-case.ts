import { TIMELINE_PAGE_LIMIT, TimelinePage } from './timeline-page';
import { TimelineFilter, TimelineQuery } from './timeline-query';

const DEFAULT_TIMEZONE = 'America/Fortaleza';

/**
 * Filtra e pagina os acontecimentos confirmados do titular. "Próximos" vem
 * só na primeira página; as seguintes continuam o passado.
 */
export class ListTimelineUseCase {
  constructor(private readonly query: TimelineQuery) {}

  async execute(
    input: { holderId: string; filter: TimelineFilter; cursor?: string; timezone?: string },
    now = new Date(),
  ): Promise<TimelinePage> {
    const cursor = input.cursor ? TimelinePage.readCursor(input.cursor) : null;
    const { upcoming, past } = await this.query.page(input.holderId, input.filter, cursor, {
      limit: TIMELINE_PAGE_LIMIT + 1,
      now,
    });
    return TimelinePage.build(
      cursor ? [] : upcoming.slice(0, TIMELINE_PAGE_LIMIT),
      past,
      input.timezone ?? DEFAULT_TIMEZONE,
    );
  }
}
