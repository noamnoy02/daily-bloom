import type { AppData, Habit, ISODate } from './types';
import { addDays, diffDays, toISODate, weekDays, weekday } from './dates';
import {
  habitDoneOn,
  habitWeekProgress,
  mealsForDay,
  completedThisWeek,
  waterGoalReached,
  workoutGoalForWeek,
  weekKey,
} from './selectors';

export const AVOID_MILESTONES = [3, 7, 14, 30, 60, 90, 180, 365];

function createdDay(h: Habit): ISODate {
  return toISODate(h.createdAt);
}

/** Clean days so far for an 'avoid' habit. Today counts as a clean day unless a slip was logged today. */
export function cleanDays(habit: Habit, today: ISODate): number {
  const start = habit.startDate || createdDay(habit);
  const slips = (habit.slips || []).filter((d) => d <= today).sort();
  const lastSlip = slips[slips.length - 1];
  const from = lastSlip && lastSlip >= start ? addDays(lastSlip, 1) : start;
  return Math.max(0, diffDays(from, today) + 1);
}

export function nextMilestone(days: number): number | null {
  return AVOID_MILESTONES.find((m) => m > days) ?? null;
}

export interface Streak {
  count: number;
  unit: 'day' | 'week';
}

/** Current streak for any habit. An unfinished today (or this week) does not break the streak. */
export function habitStreak(data: AppData, habit: Habit, today: ISODate): Streak {
  if (habit.kind === 'avoid') return { count: cleanDays(habit, today), unit: 'day' };
  const start = createdDay(habit);
  if (habit.frequency.type === 'weekly') {
    let ws = weekKey(data, today);
    let count = 0;
    const current = habitWeekProgress(data, habit, ws);
    if (current.target > 0 && current.done >= current.target) count++;
    for (let i = 0; i < 104; i++) {
      ws = addDays(ws, -7);
      if (addDays(ws, 6) < start) break;
      const p = habitWeekProgress(data, habit, ws);
      if (p.target > 0 && p.done >= p.target) count++;
      else break;
    }
    return { count, unit: 'week' };
  }
  const days = habit.frequency.days;
  if (!days.length) return { count: 0, unit: 'day' };
  let count = 0;
  let d = today;
  for (let i = 0; i < 400 && d >= start; i++, d = addDays(d, -1)) {
    if (!days.includes(weekday(d))) continue;
    if (habitDoneOn(data, habit.id, d)) count++;
    else if (d === today) continue; // still time today
    else break;
  }
  return { count, unit: 'day' };
}

export interface Medal {
  id: string;
  name: string;
  description: string;
  earned: boolean;
  current: number;
  target: number;
  /** Short call to action shown as "Next up". */
  next: string;
}

/** Medals for one week, computed only from what was recorded. */
export function weekMedals(data: AppData, weekStart: ISODate, today: ISODate): Medal[] {
  const en = data.settings.enabled;
  const days = weekDays(weekStart);
  const out: Medal[] = [];

  if (en.water) {
    const n = days.filter((d) => d <= today && waterGoalReached(data, d)).length;
    out.push({
      id: 'hydrated',
      name: 'Hydrated',
      description: 'Reach your water goal on 5 days',
      earned: n >= 5,
      current: Math.min(n, 5),
      target: 5,
      next: 'Reach your water goal',
    });
  }
  if (en.workouts) {
    const goal = workoutGoalForWeek(data, weekStart);
    const done = completedThisWeek(data, weekStart).length;
    if (goal > 0)
      out.push({
        id: 'moved',
        name: 'On the move',
        description: `Complete ${goal} workout${goal === 1 ? '' : 's'}`,
        earned: done >= goal,
        current: Math.min(done, goal),
        target: goal,
        next: 'Log a workout',
      });
  }
  if (en.food) {
    const n = days.filter((d) => d <= today && mealsForDay(data, d).length > 0).length;
    out.push({
      id: 'journal',
      name: 'Food journal',
      description: 'Log meals on 5 days',
      earned: n >= 5,
      current: Math.min(n, 5),
      target: 5,
      next: 'Log a meal',
    });
  }
  if (en.habits) {
    const active = data.habits.filter((h) => h.status === 'active' && h.kind !== 'avoid');
    if (active.length) {
      const met = active.filter((h) => {
        const p = habitWeekProgress(data, h, weekStart);
        return p.target > 0 && p.done >= p.target;
      }).length;
      out.push({
        id: 'habits',
        name: 'Habit hero',
        description: 'Hit every habit target this week',
        earned: met === active.length,
        current: met,
        target: active.length,
        next: 'Check off a habit',
      });
    }
    const weekEnd = addDays(weekStart, 6) < today ? addDays(weekStart, 6) : today;
    const best = Math.max(
      0,
      ...data.habits.filter((h) => h.status !== 'archived').map((h) => {
        const s = habitStreak(data, h, weekEnd);
        return s.unit === 'day' ? s.count : s.count * 7;
      }),
    );
    if (data.habits.length) {
      out.push({
        id: 'streak',
        name: 'Steady',
        description: 'Keep any habit going for 7 days',
        earned: best >= 7,
        current: Math.min(best, 7),
        target: 7,
        next: 'Keep your streak going',
      });
    }
  }
  return out;
}

/** The unearned medal closest to being earned. */
export function nextMedal(medals: Medal[]): Medal | null {
  const open = medals.filter((m) => !m.earned);
  if (!open.length) return null;
  return open.sort((a, b) => b.current / b.target - a.current / a.target)[0];
}

/** All-time medal shelf: how many weeks each weekly medal was earned, plus clean-day milestones reached. */
export function medalShelf(data: AppData, today: ISODate): { id: string; name: string; detail: string; count: number }[] {
  const firstTimes = [
    ...data.water.map((w) => w.at),
    ...data.meals.map((m) => m.at),
    ...data.sessions.map((s) => s.createdAt),
    ...data.habits.map((h) => h.createdAt),
  ];
  const shelf = new Map<string, { id: string; name: string; detail: string; count: number }>();
  if (firstTimes.length) {
    let ws = weekKey(data, toISODate(Math.min(...firstTimes)));
    const end = weekKey(data, today);
    for (let i = 0; i < 260 && ws <= end; i++, ws = addDays(ws, 7)) {
      for (const m of weekMedals(data, ws, today)) {
        if (!m.earned) continue;
        const e = shelf.get(m.id) || { id: m.id, name: m.name, detail: m.description, count: 0 };
        e.count++;
        shelf.set(m.id, e);
      }
    }
  }
  const out = [...shelf.values()];
  for (const h of data.habits.filter((x) => x.kind === 'avoid')) {
    const days = cleanDays(h, today);
    const reached = AVOID_MILESTONES.filter((m) => m <= days);
    if (reached.length)
      out.push({
        id: `avoid-${h.id}`,
        name: `${reached[reached.length - 1]} days ${h.name.toLowerCase()}`,
        detail: `${reached.length} milestone${reached.length === 1 ? '' : 's'} reached`,
        count: reached.length,
      });
  }
  return out;
}
