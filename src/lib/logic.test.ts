import { describe, it, expect } from 'vitest';
import { emptyData } from './types';
import { combine, startOfWeek, addDays } from './dates';
import { completedThisWeek, weekSummary, workoutGoalForWeek, habitWeekProgress } from './selectors';
import { dueNow, nextWaterReminder, scheduledForDay, waterSlotsForDay } from './reminders';

const TODAY = '2026-11-16'; // Monday
const WEEK = startOfWeek(TODAY, 0); // Sunday 2026-11-15

describe('weekly workouts', () => {
  it('counts only completed sessions and keeps scheduled ones upcoming', () => {
    const d = emptyData();
    d.sessions.push({ id: 'a', name: 'Pilates', date: '2026-11-19', status: 'scheduled', createdAt: 1 });
    d.sessions.push({ id: 'b', name: 'Walk', date: '2026-11-17', status: 'done', completedAt: 1, createdAt: 1 });
    const s = weekSummary(d, WEEK, TODAY);
    expect(s.workoutsDone).toBe(1);
    expect(s.upcoming.map((x) => x.id)).toEqual(['a']);
    d.sessions[0].status = 'done';
    expect(completedThisWeek(d, WEEK).length).toBe(2);
  });

  it('moving a session to next week updates both weeks', () => {
    const d = emptyData();
    d.sessions.push({ id: 'a', name: 'Pilates', date: '2026-11-19', status: 'scheduled', createdAt: 1 });
    expect(weekSummary(d, WEEK, TODAY).upcoming.length).toBe(1);
    d.sessions[0].date = '2026-11-24';
    expect(weekSummary(d, WEEK, TODAY).upcoming.length).toBe(0);
    expect(weekSummary(d, addDays(WEEK, 7), TODAY).upcoming.length).toBe(1);
  });

  it('editing this week goal preserves earlier weeks', () => {
    const d = emptyData();
    d.settings.defaultWorkoutGoal = 3;
    const lastWeek = addDays(WEEK, -7);
    d.workoutGoals[lastWeek] = 2;
    expect(workoutGoalForWeek(d, lastWeek)).toBe(2);
    expect(workoutGoalForWeek(d, WEEK)).toBe(2); // carries forward
    d.workoutGoals[WEEK] = 4;
    expect(workoutGoalForWeek(d, WEEK)).toBe(4);
    expect(workoutGoalForWeek(d, lastWeek)).toBe(2);
    expect(workoutGoalForWeek(d, addDays(WEEK, 7))).toBe(4);
    expect(workoutGoalForWeek(d, addDays(WEEK, -14))).toBe(3);
  });
});

describe('habits', () => {
  it('flexible weekly habit progress follows logs', () => {
    const d = emptyData();
    d.habits.push({ id: 'h', name: 'Read', frequency: { type: 'weekly', timesPerWeek: 3 }, status: 'active', createdAt: 1 });
    d.habitLogs.push({ id: '1', habitId: 'h', date: '2026-11-16', at: 1 });
    expect(habitWeekProgress(d, d.habits[0], WEEK)).toEqual({ done: 1, target: 3 });
    d.habitLogs.pop();
    expect(habitWeekProgress(d, d.habits[0], WEEK)).toEqual({ done: 0, target: 3 });
  });
});

describe('water reminders', () => {
  function withReminder() {
    const d = emptyData();
    d.settings.setupDone = true;
    d.settings.waterReminder = { enabled: true, intervalMin: 120, start: '09:00', end: '19:00' };
    return d;
  }

  it('builds slots every two hours between start and end', () => {
    const d = withReminder();
    const slots = waterSlotsForDay(d, TODAY).map((t) => new Date(t).getHours());
    expect(slots).toEqual([9, 11, 13, 15, 17, 19]);
  });

  it('fires a slot once, within the grace window', () => {
    const d = withReminder();
    const at = combine(TODAY, '11:00');
    expect(dueNow(d, at + 60000).map((r) => r.key)).toEqual([`water:${TODAY}:11:00`]);
    d.firedReminders[`water:${TODAY}:11:00`] = at;
    expect(dueNow(d, at + 60000)).toEqual([]);
    expect(dueNow(d, at + 11 * 60000)).toEqual([]); // past grace, missed rather than late
  });

  it('changing the interval cancels the old slots', () => {
    const d = withReminder();
    const old = combine(TODAY, '11:00');
    expect(dueNow(d, old + 1000).length).toBe(1);
    d.settings.waterReminder.intervalMin = 180; // 09, 12, 15, 18
    expect(dueNow(d, old + 1000).length).toBe(0);
    expect(nextWaterReminder(d, combine(TODAY, '10:00'))?.at).toBe(combine(TODAY, '12:00'));
    d.settings.waterReminder.enabled = false;
    expect(scheduledForDay(d, TODAY)).toEqual([]);
    expect(nextWaterReminder(d, combine(TODAY, '10:00'))).toBeNull();
  });

  it('stops once the goal is reached and resumes next day', () => {
    const d = withReminder();
    d.water.push({ id: 'w', at: combine(TODAY, '08:00'), ml: 2000 });
    expect(scheduledForDay(d, TODAY)).toEqual([]);
    const next = nextWaterReminder(d, combine(TODAY, '10:00'));
    expect(next?.at).toBe(combine(addDays(TODAY, 1), '09:00'));
  });
});
