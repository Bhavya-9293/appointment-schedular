import { IsBoolean, IsDateString, IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export type ClinicClosureType = 'holiday' | 'closure' | 'emergency';

export class CreateClinicHolidayDto {
  @IsDateString({ strict: true })
  startDate!: string;

  @IsDateString({ strict: true })
  endDate!: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsEnum(['holiday', 'closure', 'emergency'])
  type!: ClinicClosureType;

  @IsBoolean()
  closed!: boolean;

  @IsOptional()
  @IsBoolean()
  emergency?: boolean;
}
