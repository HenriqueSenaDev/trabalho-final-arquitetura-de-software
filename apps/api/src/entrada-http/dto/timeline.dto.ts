import { Transform, Type } from 'class-transformer';
import { IsArray, IsDate, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { TIMELINE_KINDS, TimelineKind } from '../../linha-do-tempo/timeline-item';

export class TimelineFilterQuery {
  /** Ex.: `?kinds=CONSULTATION,RETURN` */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',') : value))
  @IsArray()
  @IsIn(TIMELINE_KINDS, { each: true })
  kinds?: TimelineKind[];

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  cursor?: string;

  /** Fuso do aparelho, para agrupar por mês como o titular vê o calendário. */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;
}
