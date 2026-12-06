import { Type } from 'class-transformer';
import { IsDate, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class ScheduleReminderDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  title!: string;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @IsIn(['SINGLE', 'PERIODIC'])
  frequency!: 'SINGLE' | 'PERIODIC';

  @IsOptional()
  @IsInt()
  @Min(15)
  @Max(7 * 24 * 60)
  intervalMinutes?: number;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;
}

export class RescheduleReminderDto {
  @Type(() => Date)
  @IsDate()
  startsAt!: Date;
}

export class ListRemindersQuery {
  @IsOptional()
  @IsUUID()
  originId?: string;
}
