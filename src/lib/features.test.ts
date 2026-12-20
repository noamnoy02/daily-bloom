import { describe, it, expect } from 'vitest';
import { parseQuickAdd } from './quickadd';
import { cleanDays, habitStreak, nextMilestone, weekMedals } from './streaks';
import { emptyData, type Habit } from './types';
import { combine, addDays } from './dates';
import { agendaFor, eventOccursOn, habitDoneOn, habitWeekProgress } from './selectors';

const TODAY = '2026-12-20'; // Sunday

describe('quick add', () => {
  it('reads a one-off with weekday and time', () => {
    const r = parseQuickAdd('dentist Tue 4pm', TODAY);
    expect(r).toMatchObject({ title: 'Dentist', date: '2026-12-22', start: '16:00', isWorkout: false });
  });
  it('reads a repeating workout', () => {
    const r = parseQuickAdd('pilates every mon wed 8am', TODAY);
    expect(r).toMatchObject({ title: 'Pilates', repeatDays: [1, 3], start: '08:00', date: '2026-12-21', isWorkout: true });
  });
  it('reads a month and day', () => {
    expect(parseQuickAdd("mom's birthday dec 20", TODAY)).toMatchObject({ title: "Mom's birthday", date: '2026-12-20' });
    expect(parseQuickAdd('trip 3 jan', TODAY)).toMatchObject({ title: 'Trip', date: '2027-01-03' });
    expect(parseQuickAdd('party 5/1', TODAY)).toMatchObject({ title: 'Party', date: '2027-01-05' });
  });
  it('reads tomorrow and a time range', () => {
    expect(parseQuickAdd('team call tomorrow 12:30-13:00', TODAY)).toMatchObject({
      title: 'Team call',
      date: '2026-12-21',
      start: '12:30',
      end: '13:00',
    });
    expect(parseQuickAdd('lunch with dana 1-2pm', TODAY)).toMatchObject({ title: 'Lunch with dana', start: '13:00', end: '14:00' });
  });
  it('handles next week and plain titles', () => {
    expect(parseQuickAdd('haircut next fri', TODAY, { weekStartsOn: 0 })).toMatchObject({ date: '2027-01-01' });
    const plain = parseQuickAdd('call grandma', TODAY);
    expect(plain.title).toBe('Call grandma');
    expect(plain.date).toBeUndefined();
    expect(plain.start).toBeUndefined();
    expect(parseQuickAdd('wedding sat at 7pm', TODAY)).toMatchObject({ title: 'Wedding', date: '2026-12-26', start: '19:00' });
  });
  it('treats saved plan names as workouts', () => {
    expect(parseQuickAdd('Leg day thu', TODAY, { workoutNames: ['Leg day'] }).isWorkout).toBe(true);
  });
});

function habit(p: Partial<Habit>): Habit {
  return {
    id: 'h',
    name: 'Habit',
    frequency: { type: 'days', days: [0, 1, 2, 3, 4, 5, 6] },
    status: 'active',
    createdAt: combine('2026-12-01', '09:00'),
    ...p,
  };
}

describe('streaks', () => {
  it('counts clean days for an avoid habit and resets on a slip', () => {
    const h = habit({ kind: 'avoid', name: 'Sugar-free', startDate: '2026-12-17' });
    expect(cleanDays(h, TODAY)).toBe(4);
    expect(nextMilestone(4)).toBe(7);
    h.slips = ['2026-12-19'];
    expect(cleanDays(h, TODAY)).toBe(1);
    h.slips = ['2026-12-20'];
    expect(cleanDays(h, TODAY)).toBe(0);
  });

  it('keeps a daily streak alive while today is still open', () => {
    const d = emptyData();
    const h = habit({});
    d.habits.push(h);
    for (const day of ['2026-12-17', '2026-12-18', '2026-12-19']) d.habitLogs.push({ id: day, habitId: 'h', date: day, at: 1 });
    expect(habitStreak(d, h, TODAY)).toEqual({ count: 3, unit: 'day' });
    d.habitLogs.push({ id: 't', habitId: 'h', date: TODAY, at: 1 });
    expect(habitStreak(d, h, TODAY).count).toBe(4);
  });

  it('counter habits only count once the target is reached', () => {
    const d = emptyData();
    const h = habit({ quantity: { target: 20, unit: 'pages' }, frequency: { type: 'weekly', timesPerWeek: 3 } });
    d.habits.push(h);
    d.habitLogs.push({ id: '1', habitId: 'h', date: TODAY, amount: 14, at: 1 });
    expect(habitDoneOn(d, 'h', TODAY)).toBe(false);
    expect(habitWeekProgress(d, h, TODAY, TODAY).done).toBe(0);
    d.habitLogs[0].amount = 20;
    expect(habitDoneOn(d, 'h', TODAY)).toBe(true);
    expect(habitWeekProgress(d, h, TODAY, TODAY).done).toBe(1);
  });

  it('awards the workout medal from completed workouts only', () => {
    const d = emptyData();
    d.settings.defaultWorkoutGoal = 2;
    d.sessions.push({ id: 'a', name: 'Walk', date: TODAY, status: 'done', createdAt: 1 });
    d.sessions.push({ id: 'b', name: 'Gym', date: addDays(TODAY, 2), status: 'scheduled', createdAt: 1 });
    const moved = () => weekMedals(d, TODAY, TODAY).find((m) => m.id === 'moved')!;
    expect(moved()).toMatchObject({ earned: false, current: 1, target: 2 });
    d.sessions[1].status = 'done';
    expect(moved().earned).toBe(true);
  });
});

describe('calendar', () => {
  it('expands repeating events and merges the agenda in time order', () => {
    const d = emptyData();
    d.events.push({ id: 'e', title: 'Team call', date: '2026-12-14', start: '12:00', repeatDays: [1, 3], createdAt: 1 });
    expect(eventOccursOn(d.events[0], '2026-12-21')).toBe(true);
    expect(eventOccursOn(d.events[0], '2026-12-22')).toBe(false);
    expect(eventOccursOn(d.events[0], '2026-12-07')).toBe(false);
    d.sessions.push({ id: 's', name: 'Pilates', date: '2026-12-21', time: '08:00', status: 'scheduled', createdAt: 1 });
    d.google.events.push({ id: 'g', calendarId: 'c', calendarName: 'Work', title: 'Dentist', date: '2026-12-21', start: '16:00', end: '17:00', allDay: false });
    expect(agendaFor(d, '2026-12-21').map((i) => i.title)).toEqual(['Pilates', 'Team call', 'Dentist']);
  });
});

import { toLocalEvents } from './google';
describe('google events', () => {
  it('converts timed and multi-day all-day events', () => {
    const cal = { id: 'c', name: 'Personal' };
    const timed = toLocalEvents({ id: '1', summary: 'Dentist', start: { dateTime: '2026-12-22T16:00:00' }, end: { dateTime: '2026-12-22T17:00:00' } }, cal);
    expect(timed).toEqual([expect.objectContaining({ date: '2026-12-22', start: '16:00', end: '17:00', allDay: false, title: 'Dentist' })]);
    const trip = toLocalEvents({ id: '2', summary: 'Trip', start: { date: '2026-12-24' }, end: { date: '2026-12-27' } }, cal);
    expect(trip.map((e) => e.date)).toEqual(['2026-12-24', '2026-12-25', '2026-12-26']);
    expect(toLocalEvents({ id: '3', status: 'cancelled', start: { date: '2026-12-24' } }, cal)).toEqual([]);
  });
});
