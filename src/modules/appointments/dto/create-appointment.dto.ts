import { IsOptional, IsString, Length, Matches } from 'class-validator';

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class CreateAppointmentDto {
  @Matches(UUID_REGEX, { message: 'doctorId must be a valid UUID' })
  doctorId!: string;

  @Matches(PHONE_REGEX, { message: 'patientPhone must be 7-15 digits, optional leading +' })
  patientPhone!: string;

  @IsOptional()
  @IsString()
  @Length(2, 120)
  patientName?: string;

  @IsOptional()
  @IsString()
  @Length(2, 500)
  reason?: string;

  @Matches(DATE_REGEX, { message: 'appointmentDate must be YYYY-MM-DD' })
  appointmentDate!: string;

  @Matches(TIME_REGEX, { message: 'slotTime must be HH:mm' })
  slotTime!: string;
}
