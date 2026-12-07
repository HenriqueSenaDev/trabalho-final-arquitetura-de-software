import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { HolderContext } from '../acesso-conta/holder-context';
import { ListIndicatorsUseCase } from '../indicadores/list-indicators.use-case';
import { RecordIndicatorUseCase } from '../indicadores/record-indicator.use-case';
import { IndicatorFilterQuery, RecordIndicatorDto } from './dto/indicators.dto';
import { Holder } from './session.guard';

@Controller('indicators')
export class IndicatorsController {
  constructor(
    private readonly recordIndicator: RecordIndicatorUseCase,
    private readonly listIndicators: ListIndicatorsUseCase,
  ) {}

  @Post()
  record(@Holder() context: HolderContext, @Body() body: RecordIndicatorDto) {
    return this.recordIndicator.execute({ holderId: context.holderId, ...body });
  }

  @Get()
  list(@Holder() context: HolderContext, @Query() query: IndicatorFilterQuery) {
    const { type, from, to } = query;
    return this.listIndicators.execute({ holderId: context.holderId, type, period: { from, to } });
  }
}
