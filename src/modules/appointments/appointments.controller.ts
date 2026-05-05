import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { todayDateString } from '../../utils/date.util';
import { Appointment } from './appointment.entity';
import { AppointmentsService } from './appointments.service';
import { AvailabilityService, DayAvailability, NextAvailableResult } from './availability.service';
import { AvailabilityQueryDto } from './dto/availability-query.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';

@Controller()
export class AppointmentsController {
  constructor(
    private readonly appointments: AppointmentsService,
    private readonly availability: AvailabilityService,
  ) {}

  /**
   * GET /api/doctors/:id/availability?date=YYYY-MM-DD
   * Returns availability for the given date (default = today). If the day is
   * fully booked / non-working, the response includes the next available day.
   */
  @Get('doctors/:id/availability')
  async getAvailability(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() q: AvailabilityQueryDto,
  ): Promise<{ requested: DayAvailability; next: NextAvailableResult }> {
    const doctor = await this.availability.getDoctor(id);
    const date = q.date ?? todayDateString();
    const requested = await this.availability.getDayAvailability(doctor, date);
    const next = await this.availability.findNextAvailableDay(id, date, q.maxLookaheadDays);
    return { requested, next };
  }

  /**
   * GET /api/doctors/:id/next-available?date=...&maxLookaheadDays=...
   */
  @Get('doctors/:id/next-available')
  nextAvailable(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() q: AvailabilityQueryDto,
  ): Promise<NextAvailableResult> {
    return this.availability.findNextAvailableDay(id, q.date, q.maxLookaheadDays);
  }

  /** POST /api/appointments  — book a slot. */
  @Post('appointments')
  book(@Body() dto: CreateAppointmentDto): Promise<Appointment> {
    return this.appointments.book(dto);
  }

  /** GET /api/appointments?phone=... */
  @Get('appointments')
  list(@Query('phone') phone?: string): Promise<Appointment[]> {
    return phone ? this.appointments.findByPhone(phone) : Promise.resolve([]);
  }

  /** GET /api/doctors/:id/appointments?date=YYYY-MM-DD */
  @Get('doctors/:id/appointments')
  listForDoctor(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('date') date?: string,
  ): Promise<Appointment[]> {
    return this.appointments.findByDoctor(id, date);
  }

  /** PATCH /api/appointments/:id/cancel */
  @Patch('appointments/:id/cancel')
  @HttpCode(HttpStatus.OK)
  cancel(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query('phone') phone?: string,
  ): Promise<Appointment> {
    return phone ? this.appointments.cancelByPatient(id, phone) : this.appointments.cancel(id);
  }
}
