import type { AppData, CalEvent, ExternalEvent, Habit, HabitLog, HHMM, ISODate, MealEntry, WaterEntry, WorkoutSession } from './types';
import { addDays, diffDays, startOfWeek, toISODate, weekDays, weekday } from './dates';

// ---------- water ----------
export function waterEntriesForDay(data: AppData, day: ISODate): WaterEntry[] {
  return data.water.filter((w) => toISODate(w.at) === day).sort((a, b) => a.at - b.at);
}

export function waterTotalForDay(data: AppData, day: ISODate): number {
  return waterEntriesForDay(data, day).reduce((s, w) => s + w.ml, 0);
}

export function waterGoalReached(data: AppData, day: ISODate): boolean {
  return waterTotalForDay(data, day) >= data.settings.waterGoalMl;
}

// ---------- meals ----------
export function mealsForDay(data: AppData, day: ISODate): MealEntry[] {
  return data.meals.filter((m) => toISODate(m.at) === day).sort((a, b) => a.at - b.at);
}

export function mealDays(data: AppData): ISODate[] {
  const set = new Set(data.meals.map((m) => toISODate(m.at)));
  return [...set].sort((a, b) => (a < b ? 1 : -1));
}

// ---------- workouts ----------
export function weekKey(data: AppData, day: ISODate): ISODate {
  return startOfWeek(day, data.settings.weekStartsOn);
}

/** Goal for the week containing `day`: explicit goal for that week, else the latest goal set for an earlier week, else default. */
export function workoutGoalForWeek(data: AppData, weekStart: ISODate): number {
  if (data.workoutGoals[weekStart] !== undefined) return data.workoutGoals[weekStart];
  const earlier = Object.keys(data.workoutGoals)
    .filter((k) => k < weekStart)
    .sort();
  if (earlier.length) return data.workoutGoals[earlier[earlier.length - 1]];
  return data.settings.defaultWorkoutGoal;
}

export function sessionsForDay(data: AppData, day: ISODate): WorkoutSession[] {
  return data.sessions
    .filter((s) => s.date === day)
    .sort((a, b) => (a.time || '99').localeCompare(b.time || '99') || a.createdAt - b.createdAt);
}

export function sessionsForWeek(data: AppData, weekStart: ISODate): WorkoutSession[] {
  const days = new Set(weekDays(weekStart));
  return data.sessions
    .filter((s) => days.has(s.date))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99'));
}

export function completedThisWeek(data: AppData, weekStart: ISODate): WorkoutSession[] {
  return sessionsForWeek(data, weekStart).filter((s) => s.status === 'done');
}

export function upcomingSessions(data: AppData, fromDay: ISODate, nowMs: number): WorkoutSession[] {
  return data.sessions
    .filter((s) => s.status === 'scheduled' && s.date >= fromDay)
    .filter((s) => {
      if (s.date > fromDay) return true;
      // today: keep it as upcoming even if time passed (still can be done)
      return true;
    })
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99'));
}

/** The next scheduled workout: today's (earliest, including overdue), else the nearest future one. */
export function nextScheduledSession(data: AppData, today: ISODate, nowMs: number): WorkoutSession | null {
  const list = upcomingSessions(data, today, nowMs);
  return list[0] || null;
}

// ---------- habits ----------
export function activeHabits(data: AppData): Habit[] {
  return data.habits.filter((h) => h.status === 'active');
}

export function habitsDueOn(data: AppData, day: ISODate): Habit[] {
  const wd = weekday(day);
  return activeHabits(data).filter((h) => {
    if (h.frequency.type === 'days') return h.frequency.days.includes(wd);
    return true; // flexible weekly habits are available every day
  });
}

export function habitLogsForWeek(data: AppData, habitId: string, weekStart: ISODate): HabitLog[] {
  const days = new Set(weekDays(weekStart));
  return data.habitLogs.filter((l) => l.habitId === habitId && days.has(l.date));
}

export function habitLogOn(data: AppData, habitId: string, day: ISODate): HabitLog | undefined {
  return data.habitLogs.find((l) => l.habitId === habitId && l.date === day);
}

/** A day counts as done when it was checked off, or for counter habits once the target amount is reached. */
export function habitDoneOn(data: AppData, habitId: string, day: ISODate): boolean {
  const log = habitLogOn(data, habitId, day);
  if (!log) return false;
  const habit = data.habits.find((h) => h.id === habitId);
  if (habit?.quantity && log.amount !== undefined) return log.amount >= habit.quantity.target;
  return true;
}

/** Clean days inside a week for an 'avoid' habit, counting only days up to `today`. */
function avoidWeekProgress(habit: Habit, weekStart: ISODate, today: ISODate): { done: number; target: number } {
  const start = habit.startDate || toISODate(habit.createdAt);
  const slips = new Set(habit.slips || []);
  const days = weekDays(weekStart).filter((d) => d <= today && d >= start);
  return { done: days.filter((d) => !slips.has(d)).length, target: days.length };
}

export function habitWeekProgress(
  data: AppData,
  habit: Habit,
  weekStart: ISODate,
  today: ISODate = toISODate(Date.now()),
): { done: number; target: number } {
  if (habit.kind === 'avoid') return avoidWeekProgress(habit, weekStart, today);
  const done = habitLogsForWeek(data, habit.id, weekStart).filter((l) => habitDoneOn(data, habit.id, l.date)).length;
  const target = habit.frequency.type === 'weekly' ? habit.frequency.timesPerWeek : habit.frequency.days.length;
  return { done, target };
}

/** For a flexible weekly habit, has the weekly target been reached already (so extra days are a bonus)? */
export function habitWeekComplete(data: AppData, habit: Habit, weekStart: ISODate): boolean {
  const p = habitWeekProgress(data, habit, weekStart);
  return p.target > 0 && p.done >= p.target;
}

// ---------- weekly summary ----------
export interface WeekSummary {
  weekStart: ISODate;
  days: ISODate[];
  workoutsDone: number;
  workoutGoal: number;
  upcoming: WorkoutSession[];
  waterDaysReached: number;
  waterDaysCounted: number; // past days + today (future days excluded)
  mealDays: number;
  habits: { habit: Habit; done: number; target: number }[];
}

export function weekSummary(data: AppData, weekStart: ISODate, today: ISODate): WeekSummary {
  const days = weekDays(weekStart);
  const counted = days.filter((d) => d <= today);
  const waterDaysReached = counted.filter((d) => waterGoalReached(data, d)).length;
  const mealDaysCount = days.filter((d) => mealsForDay(data, d).length > 0).length;
  const done = completedThisWeek(data, weekStart).length;
  const upcoming = sessionsForWeek(data, weekStart).filter((s) => s.status === 'scheduled' && s.date >= today);
  const habits = data.habits
    .filter((h) => h.status === 'active' || habitLogsForWeek(data, h.id, weekStart).length > 0)
    .map((habit) => ({ habit, ...habitWeekProgress(data, habit, weekStart, today) }));
  return {
    weekStart,
    days,
    workoutsDone: done,
    workoutGoal: workoutGoalForWeek(data, weekStart),
    upcoming,
    waterDaysReached,
    waterDaysCounted: counted.length,
    mealDays: mealDaysCount,
    habits,
  };
}

export function hasAnyActivity(data: AppData, day: ISODate): boolean {
  return (
    waterEntriesForDay(data, day).length > 0 ||
    mealsForDay(data, day).length > 0 ||
    sessionsForDay(data, day).length > 0 ||
    data.habitLogs.some((l) => l.date === day)
  );
}

export { addDays };


// ---------- calendar ----------
export interface AgendaItem {
  id: string;
  kind: 'workout' | 'event' | 'google';
  refId: string;
  title: string;
  date: ISODate;
  start?: HHMM;
  end?: HHMM;
  status?: WorkoutSession['status'];
  color?: string;
  calendarName?: string;
}

/** Does a (possibly repeating) local event happen on `day`? */
export function eventOccursOn(ev: CalEvent, day: ISODate): boolean {
  if (day < ev.date) return false;
  if (!ev.repeatDays?.length) return ev.date === day;
  if (ev.repeatUntil && day > ev.repeatUntil) return false;
  return ev.repeatDays.includes(weekday(day));
}

export function eventsOn(data: AppData, day: ISODate): CalEvent[] {
  return data.events.filter((e) => eventOccursOn(e, day));
}

export function googleEventsOn(data: AppData, day: ISODate): ExternalEvent[] {
  const selected = new Set(data.google.calendars.filter((c) => c.selected).map((c) => c.id));
  return data.google.events.filter((e) => e.date === day && (selected.size === 0 || selected.has(e.calendarId)));
}

const byTime = (a: AgendaItem, b: AgendaItem) =>
  (a.start || '99').localeCompare(b.start || '99') || a.title.localeCompare(b.title);

/** Everything on the calendar for a day: workouts, your own events and synced Google events. */
export function agendaFor(data: AppData, day: ISODate): AgendaItem[] {
  const items: AgendaItem[] = [];
  if (data.settings.enabled.workouts) {
    for (const s of sessionsForDay(data, day)) {
      const end =
        s.time && s.durationMin
          ? minutesToHHMM(hhmmMinutes(s.time) + s.durationMin)
          : s.time
            ? minutesToHHMM(hhmmMinutes(s.time) + 60)
            : undefined;
      items.push({ id: `w:${s.id}`, kind: 'workout', refId: s.id, title: s.name, date: day, start: s.time, end, status: s.status });
    }
  }
  for (const e of eventsOn(data, day)) {
    items.push({ id: `e:${e.id}:${day}`, kind: 'event', refId: e.id, title: e.title, date: day, start: e.start, end: e.end });
  }
  for (const g of googleEventsOn(data, day)) {
    items.push({
      id: `g:${g.id}`,
      kind: 'google',
      refId: g.id,
      title: g.title,
      date: day,
      start: g.allDay ? undefined : g.start,
      end: g.allDay ? undefined : g.end,
      color: g.color,
      calendarName: g.calendarName,
    });
  }
  return items.sort(byTime);
}

export function hhmmMinutes(t: HHMM): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minutesToHHMM(min: number): HHMM {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/** The next thing on today's calendar that has not started yet, or a still-open scheduled workout. */
export function nextUpToday(data: AppData, today: ISODate, nowHHMM: HHMM): AgendaItem | null {
  const items = agendaFor(data, today).filter((i) => (i.kind === 'workout' ? i.status === 'scheduled' : true));
  const timed = items.filter((i) => i.start && i.start >= nowHHMM);
  if (timed.length) return timed[0];
  return items.find((i) => i.kind === 'workout') || null;
}

export function daysBetween(a: ISODate, b: ISODate): number {
  return diffDays(a, b);
}
