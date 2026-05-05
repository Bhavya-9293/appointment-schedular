import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { addDays, isValidDateString, timeToMinutes } from '../../utils/date.util';
import { Appointment } from './appointment.entity';
import { ClinicHoliday } from './clinic-holiday.entity';
import { Doctor } from '../doctors/doctor.entity';
import { DoctorLeave } from './doctor-leave.entity';
import { AvailabilityService, NextAvailableResult } from './availability.service';
import { CreateClinicHolidayDto } from './dto/create-clinic-holiday.dto';
import { CreateDoctorLeaveDto } from './dto/create-doctor-leave.dto';

@Injectable()
export class DoctorLeavesService {
  constructor(
    @InjectRepository(DoctorLeave)
    private readonly doctorLeaves: Repository<DoctorLeave>,
    @InjectRepository(Appointment)
    private readonly appointments: Repository<Appointment>,
    @InjectRepository(Doctor)
    private readonly doctors: Repository<Doctor>,
    @InjectRepository(ClinicHoliday)
    private readonly clinicHolidays: Repository<ClinicHoliday>,
    private readonly availability: AvailabilityService,
  ) {}

  async createLeave(doctorId: string, dto: CreateDoctorLeaveDto): Promise<{ leave: DoctorLeave; cancelled: Appointment[]; next: NextAvailableResult }> {
    if (!isValidDateString(dto.startDate) || !isValidDateString(dto.endDate)) {
      throw new BadRequestException('Invalid leave dates');
    }
    if (dto.endDate < dto.startDate) {
      throw new BadRequestException('End date must be on or after start date');
    }
    if ((dto.startTime && !dto.endTime) || (!dto.startTime && dto.endTime)) {
      throw new BadRequestException('Both startTime and endTime must be provided for partial-day leave');
    }
    if (dto.startTime && dto.endTime && timeToMinutes(dto.startTime) >= timeToMinutes(dto.endTime)) {
      throw new BadRequestException('Leave startTime must be before endTime');
    }

    const doctor = await this.doctors.findOne({ where: { id: doctorId } });
    if (!doctor) throw new NotFoundException(`Doctor ${doctorId} not found`);

    // Check for existing leave with same range and times
    const existing = await this.doctorLeaves.findOne({
      where: {
        doctorId,
        startDate: dto.startDate,
        endDate: dto.endDate,
        startTime: dto.startTime ?? null,
        endTime: dto.endTime ?? null,
      },
    });
    if (existing) {
      throw new BadRequestException(
        `Doctor already has a leave entry for ${dto.startDate} to ${dto.endDate}` +
        (dto.startTime ? ` from ${dto.startTime} to ${dto.endTime}` : ' (full day)'),
      );
    }

    const leave = this.doctorLeaves.create({
      doctorId,
      startDate: dto.startDate,
      endDate: dto.endDate,
      startTime: dto.startTime ?? null,
      endTime: dto.endTime ?? null,
      reason: dto.reason ?? null,
    });
    const savedLeave = await this.doctorLeaves.save(leave);

    const bookedAppointments = await this.appointments.find({
      where: {
        doctorId,
        status: 'BOOKED',
        appointmentDate: Between(dto.startDate, dto.endDate),
      },
    });

    const cancelled = [] as Appointment[];
    const leaveRanges = [{
      startDate: dto.startDate,
      endDate: dto.endDate,
      startTime: dto.startTime ?? null,
      endTime: dto.endTime ?? null,
    }];

    for (const appt of bookedAppointments) {
      const withinRange = leaveRanges.some((leave) => {
        if (leave.startDate > appt.appointmentDate || leave.endDate < appt.appointmentDate) {
          return false;
        }
        if (!leave.startTime || !leave.endTime) {
          return true;
        }
        const appointmentMinutes = timeToMinutes(appt.slotTime);
        return (
          appointmentMinutes >= timeToMinutes(leave.startTime) &&
          appointmentMinutes < timeToMinutes(leave.endTime)
        );
      });
      if (withinRange) {
        appt.status = 'CANCELLED';
        cancelled.push(await this.appointments.save(appt));
      }
    }

    const next = await this.availability.findNextAvailableDay(doctorId, dto.startDate);
    return { leave: savedLeave, cancelled, next };
  }

  findLeaves(doctorId: string): Promise<DoctorLeave[]> {
    return this.doctorLeaves.find({ where: { doctorId }, order: { startDate: 'ASC' } });
  }

  createClinicHoliday(dto: CreateClinicHolidayDto): Promise<ClinicHoliday> {
    if (!isValidDateString(dto.startDate) || !isValidDateString(dto.endDate)) {
      throw new BadRequestException('Invalid clinic holiday/closure dates');
    }
    if (dto.endDate < dto.startDate) {
      throw new BadRequestException('End date must be on or after start date');
    }
    
    const holiday = this.clinicHolidays.create(dto);
    return this.clinicHolidays.save(holiday).catch((err) => {
      if (this.isUniqueViolation(err)) {
        throw new BadRequestException(
          `Clinic ${dto.type} already exists for ${dto.startDate} to ${dto.endDate}`,
        );
      }
      throw err;
    });
  }

  private isUniqueViolation(err: unknown): boolean {
    if (!(err instanceof Error)) return false;
    const msg = err.message.toLowerCase();
    return (
      msg.includes('unique') ||
      msg.includes('duplicate') ||
      msg.includes('constraint')
    );
  }

  getHolidays(): Promise<ClinicHoliday[]> {
    return this.clinicHolidays.find({
      where: { type: 'holiday' },
      order: { startDate: 'ASC' },
    });
  }

  getClosures(): Promise<ClinicHoliday[]> {
    return this.clinicHolidays.find({
      where: { closed: true },
      order: { startDate: 'ASC' },
    });
  }

  async removeClinicHoliday(id: string): Promise<{ message: string }> {
    const result = await this.clinicHolidays.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Clinic holiday/closure ${id} not found`);
    }
    return { message: `Clinic holiday/closure ${id} deleted successfully` };
  }
}
