import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  Min,
} from 'class-validator';

const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export class CreateDoctorDto {
  @IsString()
  @Length(2, 120)
  name!: string;

  @IsOptional()
  @IsString()
  @Length(2, 120)
  specialization?: string;

  @IsOptional()
  @IsString()
  @Length(5, 250)
  address?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  availableDays!: number[];

  @Matches(TIME_REGEX, { message: 'startTime must be HH:mm (00:00-23:59)' })
  startTime!: string;

  @Matches(TIME_REGEX, { message: 'endTime must be HH:mm (00:00-23:59)' })
  endTime!: string;

  @IsInt()
  @Min(5)
  @Max(240)
  slotDurationMinutes!: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}
