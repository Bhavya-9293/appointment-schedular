import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  addDays,
  compareDates,
  getWeekday,
  isValidDateString,
  todayDateString,
  timeToMinutes,
} from '../../utils/date.util';
import { availableSlots, generateSlots } from '../../utils/slot.util';
import { Doctor } from '../doctors/doctor.entity';
import { Appointment } from './appointment.entity';
import { DoctorLeave } from './doctor-leave.entity';
import { ClinicHoliday } from './clinic-holiday.entity';

export interface DayAvailability {
  date: string;
  weekday: number;
  isWorkingDay: boolean;
  totalSlots: number;
  bookedSlots: number;
  availableSlots: string[];
}

export interface NextAvailableResult {
  doctorId: string;
  searchedFrom: string;
  maxLookaheadDays: number;
  found: boolean;
  nextAvailableDay: DayAvailability | null;
  message: string;
}

@Injectable()
export class AvailabilityService {
  constructor(
    @InjectRepository(Doctor) private readonly doctors: Repository<Doctor>,
    @InjectRepository(Appointment)
    private readonly appointments: Repository<Appointment>,
    @InjectRepository(DoctorLeave)
    private readonly doctorLeaves: Repository<DoctorLeave>,
    @InjectRepository(ClinicHoliday)
    private readonly clinicHolidays: Repository<ClinicHoliday>,
    private readonly config: ConfigService,
  ) {}

  /** Resolve doctor or throw 404. */
  async getDoctor(doctorId: string): Promise<Doctor> {
    const doctor = await this.doctors.findOne({ where: { id: doctorId } });
    if (!doctor) throw new NotFoundException(`Doctor ${doctorId} not found`);
    return doctor;
  }

  /** Compute availability for a single date. */
  async getDayAvailability(doctor: Doctor, date: string): Promise<DayAvailability> {
    if (!isValidDateString(date)) {
      throw new BadRequestException(`Invalid date ${date}`);
    }
    const weekday = getWeekday(date);
    const clinicClosed = await this.isClinicClosed(date);
    const leaves = await this.getLeavesForDate(doctor.id, date);
    const hasFullDayLeave = this.hasFullDayLeave(leaves);
    const isWorkingDay = doctor.active && doctor.availableDays.includes(weekday) && !clinicClosed && !hasFullDayLeave;

    if (!isWorkingDay) {
      return {
        date,
        weekday,
        isWorkingDay: false,
        totalSlots: 0,
        bookedSlots: 0,
        availableSlots: [],
      };
    }

    let all = generateSlots({
      startTime: doctor.startTime,
      endTime: doctor.endTime,
      slotDurationMinutes: doctor.slotDurationMinutes,
    });

    if (this.isToday(date)) {
      const nowMinutes = this.currentTimeMinutes();
      if (nowMinutes >= timeToMinutes(doctor.endTime)) {
        return {
          date,
          weekday,
          isWorkingDay: false,
          totalSlots: 0,
          bookedSlots: 0,
          availableSlots: [],
        };
      }
      all = all.filter((slot) => timeToMinutes(slot) >= nowMinutes);
    }

    if (leaves.length > 0) {
      const blockedRanges = leaves
        .filter((leave) => leave.startTime && leave.endTime)
        .map((leave) => ({ start: leave.startTime!, end: leave.endTime! }));
      all = all.filter((slot) => !blockedRanges.some((range) => this.isSlotInRange(slot, range)));
    }

    const booked = await this.appointments.find({
      where: { doctorId: doctor.id, appointmentDate: date, status: In(['BOOKED']) },
      select: ['slotTime'],
    });
    const bookedTimes = booked.map((b) => b.slotTime);
    const free = availableSlots(all, bookedTimes);

    return {
      date,
      weekday,
      isWorkingDay: true,
      totalSlots: all.length,
      bookedSlots: bookedTimes.length,
      availableSlots: free,
    };
  }

  /**
   * Walk forward from `fromDate` until a working day with at least one open
   * slot is found, or until `maxLookaheadDays` is exhausted.
   */
  async findNextAvailableDay(
    doctorId: string,
    fromDate?: string,
    maxLookaheadDays?: number,
  ): Promise<NextAvailableResult> {
    const doctor = await this.getDoctor(doctorId);
    const start = fromDate && isValidDateString(fromDate) ? fromDate : todayDateString();
    const fallback = this.config.get<number>('BOOKING_MAX_LOOKAHEAD_DAYS', 30);
    const horizon = Number(maxLookaheadDays ?? fallback);

    for (let offset = 0; offset < horizon; offset++) {
      const date = addDays(start, offset);
      if (offset === 0 && this.isConsultingOver(doctor, date)) {
        continue;
      }
      const day = await this.getDayAvailability(doctor, date);
      if (day.isWorkingDay && day.availableSlots.length > 0) {
        return {
          doctorId,
          searchedFrom: start,
          maxLookaheadDays: horizon,
          found: true,
          nextAvailableDay: day,
          message: offset === 0
            ? 'Slots available today.'
            : `No appointments available today. Next available appointment is on ${day.date}.`,
        };
      }
    }

    return {
      doctorId,
      searchedFrom: start,
      maxLookaheadDays: horizon,
      found: false,
      nextAvailableDay: null,
      message: `No appointments available in the next ${horizon} days. Please contact the clinic.`,
    };
  }

  /** Helper used by booking to verify a slot is still valid + free. */
  async assertSlotBookable(
    doctor: Doctor,
    date: string,
    slotTime: string,
  ): Promise<void> {
    const day = await this.getDayAvailability(doctor, date);
    if (compareDates(date, todayDateString()) < 0) {
      throw new BadRequestException('Cannot book an appointment in the past');
    }
    if (this.isConsultingOver(doctor, date)) {
      throw new BadRequestException('Consultation hours are over for today');
    }
    if (!day.isWorkingDay) {
      throw new BadRequestException(`Doctor is not available on ${date}`);
    }
    if (!day.availableSlots.includes(slotTime)) {
      throw new ConflictException(`Slot ${slotTime} on ${date} is not available`);
    }
  }

  private currentTimeMinutes(): number {
    const now = new Date();
    return now.getHours() * 60 + now.getMinutes();
  }

  private isToday(date: string): boolean {
    return date === todayDateString();
  }

  private isConsultingOver(doctor: Doctor, date: string): boolean {
    if (!this.isToday(date)) return false;
    return this.currentTimeMinutes() >= timeToMinutes(doctor.endTime);
  }

  private async getLeavesForDate(doctorId: string, date: string): Promise<DoctorLeave[]> {
    return this.doctorLeaves
      .createQueryBuilder('leave')
      .where('leave.doctorId = :doctorId', { doctorId })
      .andWhere('leave.startDate <= :date AND leave.endDate >= :date', { date })
      .getMany();
  }

  private hasFullDayLeave(leaves: DoctorLeave[]): boolean {
    return leaves.some((leave) => !leave.startTime || !leave.endTime);
  }

  private isSlotInRange(slot: string, range: { start: string; end: string }): boolean {
    const minutes = timeToMinutes(slot);
    return minutes >= timeToMinutes(range.start) && minutes < timeToMinutes(range.end);
  }

  private async isClinicClosed(date: string): Promise<boolean> {
    const closure = await this.clinicHolidays
      .createQueryBuilder('closure')
      .where('closure.closed = :closed', { closed: true })
      .andWhere('closure.startDate <= :date AND closure.endDate >= :date', { date })
      .getOne();
    return Boolean(closure);
  }
}
