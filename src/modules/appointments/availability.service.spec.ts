import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Doctor } from '../doctors/doctor.entity';
import { Appointment } from './appointment.entity';
import { AvailabilityService } from './availability.service';
import { DoctorLeave } from './doctor-leave.entity';
import { ClinicHoliday } from './clinic-holiday.entity';

/**
 * Unit tests with hand-rolled in-memory repositories. Verifies the
 * "Next Available Day" algorithm without spinning up a real database.
 */

class FakeDoctorRepo {
  constructor(private doctors: Doctor[]) {}
  findOne(opts: { where: { id: string } }): Promise<Doctor | null> {
    return Promise.resolve(this.doctors.find((d) => d.id === opts.where.id) ?? null);
  }
}

class FakeAppointmentRepo {
  constructor(private rows: Pick<Appointment, 'doctorId' | 'appointmentDate' | 'slotTime'>[]) {}
  find(opts: {
    where: { doctorId: string; appointmentDate: string; status?: unknown };
    select?: unknown;
  }): Promise<{ slotTime: string }[]> {
    return Promise.resolve(
      this.rows
        .filter(
          (r) =>
            r.doctorId === opts.where.doctorId &&
            r.appointmentDate === opts.where.appointmentDate,
        )
        .map((r) => ({ slotTime: r.slotTime })),
    );
  }
}

class FakeDoctorLeaveRepo {
  private doctorId?: string;
  private date?: string;

  constructor(
    private rows: {
      doctorId: string;
      startDate: string;
      endDate: string;
      startTime?: string | null;
      endTime?: string | null;
    }[],
  ) {}

  createQueryBuilder(_alias: string) {
    return {
      where: (clause: string, params: { doctorId: string }) => {
        this.doctorId = params.doctorId;
        return this;
      },
      andWhere: (clause: string, params: { date: string }) => {
        this.date = params.date;
        return this;
      },
      getMany: (): Promise<typeof this.rows> =>
        Promise.resolve(
          this.rows.filter(
            (r) =>
              r.doctorId === this.doctorId &&
              r.startDate <= this.date! &&
              r.endDate >= this.date!,
          ),
        ),
    };
  }
}

class FakeClinicHolidayRepo {
  private date?: string;

  constructor(private rows: { date: string; closed: boolean }[]) {}

  createQueryBuilder(_alias: string) {
    return {
      where: (clause: string, params: { closed: boolean }) => {
        return this;
      },
      andWhere: (clause: string, params: { date: string }) => {
        this.date = params.date;
        return this;
      },
      getOne: (): Promise<{ date: string; closed: boolean } | null> =>
        Promise.resolve(
          this.rows.find((row) => row.date === this.date && row.closed) ?? null,
        ),
    };
  }
}

function makeDoctor(overrides: Partial<Doctor> = {}): Doctor {
  return {
    id: 'doc-1',
    name: 'Dr. Test',
    specialization: null,
    availableDays: [1, 2, 3, 4, 5, 6], // Mon-Sat
    startTime: '09:00',
    endTime: '17:00',
    slotDurationMinutes: 60, // 8 slots/day
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  } as Doctor;
}

async function build(
  doctors: Doctor[],
  appts: Pick<Appointment, 'doctorId' | 'appointmentDate' | 'slotTime'>[],
  leaves: { doctorId: string; startDate: string; endDate: string }[] = [],
  holidays: { date: string; closed: boolean }[] = [],
  configMap: Record<string, unknown> = {},
): Promise<AvailabilityService> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      AvailabilityService,
      { provide: getRepositoryToken(Doctor), useValue: new FakeDoctorRepo(doctors) },
      { provide: getRepositoryToken(Appointment), useValue: new FakeAppointmentRepo(appts) },
      { provide: getRepositoryToken(DoctorLeave), useValue: new FakeDoctorLeaveRepo(leaves) },
      { provide: getRepositoryToken(ClinicHoliday), useValue: new FakeClinicHolidayRepo(holidays) },
      {
        provide: ConfigService,
        useValue: { get: (k: string, d?: unknown) => configMap[k] ?? d },
      },
    ],
  }).compile();
  return moduleRef.get(AvailabilityService);
}

describe('AvailabilityService.findNextAvailableDay', () => {
  it('returns today when slots are free', async () => {
    const doctor = makeDoctor();
    const svc = await build([doctor], []);
    // 2025-01-06 is a Monday => working day, no bookings => available today.
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-06', 7);
    expect(res.found).toBe(true);
    expect(res.nextAvailableDay?.date).toBe('2025-01-06');
    expect(res.message).toMatch(/today/i);
  });

  it('skips fully-booked today and returns the next working day', async () => {
    const doctor = makeDoctor();
    // Book all 8 slots on Monday 2025-01-06
    const fullDay = ['09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00'].map(
      (slotTime) => ({ doctorId: 'doc-1', appointmentDate: '2025-01-06', slotTime }),
    );
    const svc = await build([doctor], fullDay);
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-06', 7);
    expect(res.found).toBe(true);
    expect(res.nextAvailableDay?.date).toBe('2025-01-07'); // Tue
    expect(res.message).toContain('2025-01-07');
  });

  it('skips doctor non-working days (Sunday)', async () => {
    const doctor = makeDoctor({ availableDays: [1, 2, 3, 4, 5, 6] });
    const svc = await build([doctor], []);
    // 2025-01-05 is Sunday — should jump to Monday.
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-05', 7);
    expect(res.nextAvailableDay?.date).toBe('2025-01-06');
  });

  it('skips doctor leave days', async () => {
    const doctor = makeDoctor({ availableDays: [1, 2, 3, 4, 5, 6] });
    const leaves = [{ doctorId: 'doc-1', startDate: '2025-01-06', endDate: '2025-01-06' }];
    const svc = await build([doctor], [], leaves);
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-06', 7);
    expect(res.nextAvailableDay?.date).toBe('2025-01-07');
  });

  it('skips clinic holidays', async () => {
    const doctor = makeDoctor({ availableDays: [1, 2, 3, 4, 5, 6] });
    const holidays = [{ date: '2025-01-06', closed: true }];
    const svc = await build([doctor], [], [], holidays);
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-06', 7);
    expect(res.nextAvailableDay?.date).toBe('2025-01-07');
  });

  it('retains same-day availability when leave blocks only part of the day', async () => {
    const doctor = makeDoctor({ availableDays: [1, 2, 3, 4, 5, 6] });
    const leaves = [
      {
        doctorId: 'doc-1',
        startDate: '2025-01-06',
        endDate: '2025-01-06',
        startTime: '09:00',
        endTime: '12:00',
      },
    ];
    const svc = await build([doctor], [], leaves);
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-06', 7);
    expect(res.found).toBe(true);
    expect(res.nextAvailableDay?.date).toBe('2025-01-06');
    expect(res.nextAvailableDay?.availableSlots).not.toContain('09:00');
    expect(res.nextAvailableDay?.availableSlots).toContain('12:00');
  });

  it('returns not-found when horizon exhausted', async () => {
    const doctor = makeDoctor({ availableDays: [] }); // never works
    const svc = await build([doctor], []);
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-06', 3);
    expect(res.found).toBe(false);
    expect(res.nextAvailableDay).toBeNull();
    expect(res.message).toMatch(/next 3 days/);
  });

  it('uses configured fallback when maxLookaheadDays not provided', async () => {
    const doctor = makeDoctor({ availableDays: [] });
    const svc = await build([doctor], [], [], [], { BOOKING_MAX_LOOKAHEAD_DAYS: 2 });
    const res = await svc.findNextAvailableDay('doc-1', '2025-01-06');
    expect(res.maxLookaheadDays).toBe(2);
    expect(res.found).toBe(false);
  });
});
