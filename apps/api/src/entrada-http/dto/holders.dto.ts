import { Type } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, MaxLength, ValidateNested } from 'class-validator';

export class RecoveryProofDto {
  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  secret!: string;
}

export class RecoverDto {
  @ValidateNested()
  @Type(() => RecoveryProofDto)
  proof!: RecoveryProofDto;

  /** Identifica o aparelho e é o destino dos avisos dele. */
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  deviceId!: string;
}
