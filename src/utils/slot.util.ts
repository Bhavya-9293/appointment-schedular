import { minutesToTime, timeToMinutes } from './date.util';

export interface SlotConfig {
  startTime: string; // 'HH:mm'
  endTime: string; // 'HH:mm' (exclusive)
  slotDurationMinutes: number;
}

/**
 * Generate ordered slot start times for a doctor's working window.
 * Slots that would extend past `endTime` are excluded.
 */
export function generateSlots(cfg: SlotConfig): string[] {
  const start = timeToMinutes(cfg.startTime);
  const end = timeToMinutes(cfg.endTime);
  if (cfg.slotDurationMinutes <= 0) {
    throw new Error('slotDurationMinutes must be > 0');
  }
  if (start >= end) {
    throw new Error('startTime must be before endTime');
  }

  const slots: string[] = [];
  for (let t = start; t + cfg.slotDurationMinutes <= end; t += cfg.slotDurationMinutes) {
    slots.push(minutesToTime(t));
  }
  return slots;
}

export function totalSlotsPerDay(cfg: SlotConfig): number {
  return generateSlots(cfg).length;
}

/** Subtract the set of `booked` HH:mm values from the full slot list. */
export function availableSlots(all: string[], booked: Iterable<string>): string[] {
  const taken = new Set(booked);
  return all.filter((s) => !taken.has(s));
}
