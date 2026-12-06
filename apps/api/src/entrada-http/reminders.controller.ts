import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { HolderContext } from '../acesso-conta/holder-context';
import { CancelReminderUseCase } from '../lembretes/cancel-reminder.use-case';
import { ListRemindersUseCase } from '../lembretes/list-reminders.use-case';
import { RescheduleReminderUseCase } from '../lembretes/reschedule-reminder.use-case';
import { ScheduleReminderUseCase } from '../lembretes/schedule-reminder.use-case';
import { ListRemindersQuery, RescheduleReminderDto, ScheduleReminderDto } from './dto/reminders.dto';
import { Holder } from './session.guard';

const Id = () => Param('id', ParseUUIDPipe);

/** Cria, lista, reagenda e cancela lembretes genéricos do titular. */
@Controller('reminders')
export class RemindersController {
  constructor(
    private readonly scheduleReminder: ScheduleReminderUseCase,
    private readonly rescheduleReminder: RescheduleReminderUseCase,
    private readonly cancelReminder: CancelReminderUseCase,
    private readonly listReminders: ListRemindersUseCase,
  ) {}

  @Post()
  schedule(@Holder() context: HolderContext, @Body() body: ScheduleReminderDto) {
    return this.scheduleReminder.execute({ holderId: context.holderId, kind: 'GENERIC', ...body });
  }

  @Get()
  list(@Holder() context: HolderContext, @Query() query: ListRemindersQuery) {
    return this.listReminders.execute({ holderId: context.holderId, originId: query.originId });
  }

  @Patch(':id/reschedule')
  reschedule(@Holder() context: HolderContext, @Id() id: string, @Body() body: RescheduleReminderDto) {
    return this.rescheduleReminder.execute({ holderId: context.holderId, reminderId: id, startsAt: body.startsAt });
  }

  @Patch(':id/cancel')
  cancel(@Holder() context: HolderContext, @Id() id: string) {
    return this.cancelReminder.execute({ holderId: context.holderId, reminderId: id });
  }
}
