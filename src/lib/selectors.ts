import type { AppData, Habit, HabitLog, ISODate, MealEntry, WaterEntry, WorkoutSession } from './types';
import { addDays, startOfWeek, toISODate, weekDays, weekday } from './dates';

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

export function habitDoneOn(data: AppData, habitId: string, day: ISODate): boolean {
  return !!habitLogOn(data, habitId, day);
}

export function habitWeekProgress(data: AppData, habit: Habit, weekStart: ISODate): { done: number; target: number } {
  const done = habitLogsForWeek(data, habit.id, weekStart).length;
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
    .map((habit) => ({ habit, ...habitWeekProgress(data, habit, weekStart) }));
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
