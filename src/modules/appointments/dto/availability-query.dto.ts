import { IsOptional, IsInt, Matches, Max, Min } from 'class-validator';

export class AvailabilityQueryDto {
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be YYYY-MM-DD' })
  date?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  maxLookaheadDays?: number;
}
