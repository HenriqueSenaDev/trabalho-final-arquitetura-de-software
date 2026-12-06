import { Controller, Get, Query } from '@nestjs/common';
import { HolderContext } from '../acesso-conta/holder-context';
import { ListTimelineUseCase } from '../linha-do-tempo/list-timeline.use-case';
import { TimelinePage } from '../linha-do-tempo/timeline-page';
import { TimelineFilterQuery } from './dto/timeline.dto';
import { Holder } from './session.guard';

@Controller('timeline')
export class TimelineController {
  constructor(private readonly listTimeline: ListTimelineUseCase) {}

  /** list(context, filter, cursor) */
  @Get()
  list(@Holder() context: HolderContext, @Query() query: TimelineFilterQuery): Promise<TimelinePage> {
    const { cursor, timezone, ...filter } = query;
    return this.listTimeline.execute({ holderId: context.holderId, filter, cursor, timezone });
  }
}
