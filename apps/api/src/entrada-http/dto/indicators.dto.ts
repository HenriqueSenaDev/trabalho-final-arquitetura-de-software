import { Type } from 'class-transformer';
import { IsDate, IsNotEmpty, IsNumber, IsOptional, IsString, MaxLength } from 'class-validator';

export class RecordIndicatorDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  type!: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  value!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  unit!: string;

  @Type(() => Date)
  @IsDate()
  measuredAt!: Date;
}

export class IndicatorFilterQuery {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  type?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;
}
