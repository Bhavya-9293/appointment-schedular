import {
  addDays,
  getWeekday,
  isValidDateString,
  isValidTimeString,
  minutesToTime,
  timeToMinutes,
  todayDateString,
} from './date.util';

describe('date.util', () => {
  it('validates date strings', () => {
    expect(isValidDateString('2025-01-15')).toBe(true);
    expect(isValidDateString('2025-13-01')).toBe(false);
    expect(isValidDateString('2025-02-30')).toBe(false);
    expect(isValidDateString('25-01-15')).toBe(false);
  });

  it('validates time strings', () => {
    expect(isValidTimeString('09:00')).toBe(true);
    expect(isValidTimeString('23:59')).toBe(true);
    expect(isValidTimeString('24:00')).toBe(false);
    expect(isValidTimeString('9:00')).toBe(false);
  });

  it('addDays handles month/year rollover', () => {
    expect(addDays('2025-01-31', 1)).toBe('2025-02-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29'); // leap
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
  });

  it('getWeekday returns 0..6', () => {
    expect(getWeekday('2025-01-05')).toBe(0); // Sunday
    expect(getWeekday('2025-01-06')).toBe(1); // Monday
  });

  it('time<->minutes round-trips', () => {
    expect(timeToMinutes('09:30')).toBe(570);
    expect(minutesToTime(570)).toBe('09:30');
  });

  it('todayDateString matches local YYYY-MM-DD', () => {
    const fixed = new Date(2025, 0, 9); // Jan 9, 2025 local
    expect(todayDateString(fixed)).toBe('2025-01-09');
  });
});
