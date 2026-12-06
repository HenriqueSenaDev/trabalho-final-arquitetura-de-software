import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDate,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

/** Valida só quando o campo veio; `null` não é aceito em campo obrigatório. */
const IfSent = () => ValidateIf((_object, value) => value !== undefined);

export class ReminderRequestDto {
  /** Minutos antes da consulta (5 minutos a 7 dias). */
  @IsInt()
  @Min(5)
  @Max(7 * 24 * 60)
  minutesBefore!: number;
}

export class CreateHealthRecordDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  specialty!: string;

  @Type(() => Date)
  @IsDate()
  occurredAt!: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  returnAt?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  professional?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReminderRequestDto)
  reminder?: ReminderRequestDto;
}

/** Correção parcial: campo ausente fica como está; `null` apaga um opcional e, em `reminder`, cancela o aviso. */
export class UpdateHealthRecordDto {
  @IfSent()
  @Type(() => Date)
  @IsDate()
  occurredAt?: Date;

  @IfSent()
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  specialty?: string;

  @IfSent()
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  returnAt?: Date | null;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  professional?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;

  @IsOptional()
  @ValidateNested()
  @Type(() => ReminderRequestDto)
  reminder?: ReminderRequestDto | null;
}

export class RequestUploadDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  fileName!: string;

  @IsString()
  @IsNotEmpty()
  mimeType!: string;

  @IsInt()
  @Min(1)
  sizeBytes!: number;
}

export class UploadedFileDto {
  @IsString()
  @IsNotEmpty()
  key!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  fileName!: string;
}

export class FinalizeExamDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  title!: string;

  @Type(() => Date)
  @IsDate()
  occurredAt!: Date;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  professional?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => UploadedFileDto)
  files!: UploadedFileDto[];
}

export class SaveTreatmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  dosage?: string;

  @IsInt()
  @Min(15)
  @Max(7 * 24 * 60)
  intervalMinutes!: number;

  @Type(() => Date)
  @IsDate()
  startsAt!: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  endsAt?: Date;
}

export class CloseTreatmentDto {
  @Type(() => Date)
  @IsDate()
  closeAt!: Date;
}
