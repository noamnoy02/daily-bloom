import type { AppData, ISODate } from './types';
import { combine, hhmmToMinutes, todayISO, toHHMM, startOfWeek, weekday } from './dates';
import { waterTotalForDay, habitsDueOn, habitDoneOn } from './selectors';

export interface DueReminder {
  key: string; // unique per slot; used to avoid firing twice
  at: number; // epoch ms the slot is scheduled for
  title: string;
  body: string;
  kind: 'water' | 'workout' | 'habit';
}

/** How long after a slot time it may still fire (ms). Older slots are considered missed. */
export const GRACE_MS = 10 * 60 * 1000;

/** Water reminder slots for a given day, from the current settings. Pure. */
export function waterSlotsForDay(data: AppData, day: ISODate): number[] {
  const r = data.settings.waterReminder;
  if (!r.enabled || !data.settings.enabled.water) return [];
  const interval = Math.max(15, Math.round(r.intervalMin || 0));
  const startMin = hhmmToMinutes(r.start);
  const endMin = hhmmToMinutes(r.end);
  if (endMin < startMin) return [];
  const slots: number[] = [];
  for (let m = startMin; m <= endMin; m += interval) {
    const h = Math.floor(m / 60);
    const mm = m % 60;
    slots.push(combine(day, `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`));
  }
  return slots;
}

/** Every reminder slot scheduled for a day across water, workouts and habits. Pure. */
export function scheduledForDay(data: AppData, day: ISODate): DueReminder[] {
  const out: DueReminder[] = [];
  const goal = data.settings.waterGoalMl;
  const total = waterTotalForDay(data, day);
  if (total < goal) {
    for (const at of waterSlotsForDay(data, day)) {
      out.push({
        key: `water:${day}:${toHHMM(at)}`,
        at,
        kind: 'water',
        title: 'Time for some water',
        body: `${total} of ${goal} mL so far today.`,
      });
    }
  }
  if (data.settings.enabled.workouts) {
    for (const s of data.sessions) {
      if (s.date !== day || s.status !== 'scheduled' || !s.time || s.reminderMinBefore === undefined) continue;
      const at = combine(day, s.time) - s.reminderMinBefore * 60000;
      out.push({
        key: `workout:${s.id}:${at}`,
        at,
        kind: 'workout',
        title: s.reminderMinBefore === 0 ? `${s.name} starts now` : `${s.name} in ${s.reminderMinBefore} min`,
        body: 'Open Daily Bloom to view the plan or mark it done.',
      });
    }
  }
  if (data.settings.enabled.habits) {
    for (const h of habitsDueOn(data, day)) {
      if (h.kind === 'avoid' || !h.reminderTime || habitDoneOn(data, h.id, day)) continue;
      out.push({
        key: `habit:${h.id}:${day}`,
        at: combine(day, h.reminderTime),
        kind: 'habit',
        title: `${h.icon ? h.icon + ' ' : ''}${h.name}`,
        body: 'A small step for today. Open Daily Bloom to check it off.',
      });
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

/** Reminders that should fire right now: slot time passed, within grace, not fired yet. Pure. */
export function dueNow(data: AppData, now: number = Date.now()): DueReminder[] {
  const day = todayISO(now);
  return scheduledForDay(data, day).filter(
    (r) => r.at <= now && now - r.at < GRACE_MS && !data.firedReminders[r.key],
  );
}

/** The next slot after `now`, today or on a later eligible day (up to 8 days ahead). Pure. */
export function nextReminder(data: AppData, now: number = Date.now()): DueReminder | null {
  for (let i = 0; i < 8; i++) {
    const day = todayISO(now + i * 86400000);
    const slots = scheduledForDay(data, day).filter((r) => r.at > now);
    if (slots.length) return slots[0];
  }
  return null;
}

export function nextWaterReminder(data: AppData, now: number = Date.now()): DueReminder | null {
  for (let i = 0; i < 8; i++) {
    const day = todayISO(now + i * 86400000);
    const slots = scheduledForDay(data, day).filter((r) => r.kind === 'water' && r.at > now);
    if (slots.length) return slots[0];
  }
  return null;
}

/** Drop fired keys older than two days so the map stays small. */
export function pruneFired(fired: Record<string, number>, now: number = Date.now()): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(fired)) {
    if (now - v < 2 * 86400000) out[k] = v;
  }
  return out;
}

// re-export helpers used by UI for clarity
export { startOfWeek, weekday };
