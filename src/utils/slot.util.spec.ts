import { availableSlots, generateSlots, totalSlotsPerDay } from './slot.util';

describe('slot.util', () => {
  it('generates 32 slots for 09:00-17:00 / 15min', () => {
    const slots = generateSlots({
      startTime: '09:00',
      endTime: '17:00',
      slotDurationMinutes: 15,
    });
    expect(slots).toHaveLength(32);
    expect(slots[0]).toBe('09:00');
    expect(slots.at(-1)).toBe('16:45');
  });

  it('excludes a slot that would extend past endTime', () => {
    const slots = generateSlots({
      startTime: '09:00',
      endTime: '09:25',
      slotDurationMinutes: 15,
    });
    expect(slots).toEqual(['09:00']);
  });

  it('rejects invalid configs', () => {
    expect(() =>
      generateSlots({ startTime: '17:00', endTime: '09:00', slotDurationMinutes: 15 }),
    ).toThrow();
    expect(() =>
      generateSlots({ startTime: '09:00', endTime: '17:00', slotDurationMinutes: 0 }),
    ).toThrow();
  });

  it('totalSlotsPerDay matches generateSlots length', () => {
    const cfg = { startTime: '08:00', endTime: '12:00', slotDurationMinutes: 30 };
    expect(totalSlotsPerDay(cfg)).toBe(generateSlots(cfg).length);
  });

  it('availableSlots filters booked', () => {
    const all = ['09:00', '09:15', '09:30'];
    expect(availableSlots(all, ['09:15'])).toEqual(['09:00', '09:30']);
  });
});
