import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { Appointment } from './appointment.entity';
import { AvailabilityService } from './availability.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    @InjectRepository(Appointment)
    private readonly appointments: Repository<Appointment>,
    private readonly availability: AvailabilityService,
  ) {}

  async book(dto: CreateAppointmentDto): Promise<Appointment> {
    const doctor = await this.availability.getDoctor(dto.doctorId);
    await this.availability.assertSlotBookable(doctor, dto.appointmentDate, dto.slotTime);

    const appointment = this.appointments.create({
      doctorId: doctor.id,
      patientPhone: dto.patientPhone,
      patientName: dto.patientName ?? null,
      reason: dto.reason ?? null,
      appointmentDate: dto.appointmentDate,
      slotTime: dto.slotTime,
      status: 'BOOKED',
    });

    try {
      return await this.appointments.save(appointment);
    } catch (err) {
      if (this.isUniqueViolation(err)) {
        // Concurrent booking won the race for this slot.
        throw new ConflictException(
          `Slot ${dto.slotTime} on ${dto.appointmentDate} was just booked by another patient`,
        );
      }
      this.logger.error('Failed to save appointment', err as Error);
      throw err;
    }
  }

  findByPhone(phone: string): Promise<Appointment[]> {
    return this.appointments.find({
      where: { patientPhone: phone },
      order: { appointmentDate: 'ASC', slotTime: 'ASC' },
    });
  }

  findByDoctor(doctorId: string, date?: string): Promise<Appointment[]> {
    return this.appointments.find({
      where: { doctorId, ...(date ? { appointmentDate: date } : {}) },
      order: { appointmentDate: 'ASC', slotTime: 'ASC' },
    });
  }

  async cancel(id: string): Promise<Appointment> {
    const appt = await this.appointments.findOne({ where: { id } });
    if (!appt) throw new NotFoundException(`Appointment ${id} not found`);
    if (appt.status === 'CANCELLED') return appt;
    appt.status = 'CANCELLED';
    return this.appointments.save(appt);
  }

  async cancelByPatient(id: string, phone: string): Promise<Appointment> {
    const appt = await this.appointments.findOne({ where: { id } });
    if (!appt) throw new NotFoundException(`Appointment ${id} not found`);
    if (appt.patientPhone !== phone) {
      throw new NotFoundException(`Appointment ${id} not found for phone ${phone}`);
    }
    if (appt.status === 'CANCELLED') return appt;
    appt.status = 'CANCELLED';
    return this.appointments.save(appt);
  }

  private isUniqueViolation(err: unknown): boolean {
    if (!(err instanceof QueryFailedError)) return false;
    const driverErr = (err as QueryFailedError & { driverError?: { code?: string } }).driverError;
    const code = driverErr?.code;
    // sqlite: SQLITE_CONSTRAINT_UNIQUE; postgres: 23505
    return (
      code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      code === 'SQLITE_CONSTRAINT' ||
      code === '23505' ||
      /UNIQUE/i.test(err.message)
    );
  }
}
