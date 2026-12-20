export type ISODate = string; // 'YYYY-MM-DD' in local time
export type HHMM = string; // '09:00'

export type Area = 'water' | 'food' | 'workouts' | 'habits';

export interface WaterReminder {
  enabled: boolean;
  intervalMin: number;
  start: HHMM;
  end: HHMM;
}

export interface Settings {
  setupDone: boolean;
  enabled: Record<Area, boolean>;
  waterGoalMl: number;
  weekStartsOn: number; // 0 = Sunday
  waterReminder: WaterReminder;
  defaultWorkoutGoal: number;
}

export interface WaterEntry {
  id: string;
  at: number; // epoch ms
  ml: number;
}

export type MealLabel = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface MealEntry {
  id: string;
  at: number;
  label?: MealLabel;
  description: string;
  photoId?: string;
}

export interface WorkoutPlan {
  id: string;
  name: string;
  body: string;
  link?: string;
  createdAt: number;
}

export type SessionStatus = 'scheduled' | 'done' | 'skipped';

export interface WorkoutSession {
  id: string;
  name: string;
  planId?: string;
  date: ISODate;
  time?: HHMM;
  reminderMinBefore?: number; // undefined = no reminder; 0 = at start time
  status: SessionStatus;
  completedAt?: number;
  durationMin?: number;
  notes?: string;
  createdAt: number;
}

export type HabitFrequency =
  | { type: 'days'; days: number[] } // weekday numbers 0-6
  | { type: 'weekly'; timesPerWeek: number };

export type HabitStatus = 'active' | 'paused' | 'archived';

export interface Habit {
  id: string;
  name: string;
  icon?: string;
  frequency: HabitFrequency;
  quantity?: { target: number; unit: string };
  reminderTime?: HHMM;
  status: HabitStatus;
  createdAt: number;
}

export interface HabitLog {
  id: string;
  habitId: string;
  date: ISODate;
  amount?: number;
  at: number;
}

export interface AppData {
  version: 1;
  settings: Settings;
  water: WaterEntry[];
  meals: MealEntry[];
  plans: WorkoutPlan[];
  sessions: WorkoutSession[];
  workoutGoals: Record<ISODate, number>; // keyed by week start date
  habits: Habit[];
  habitLogs: HabitLog[];
  firedReminders: Record<string, number>;
}

export const DEFAULT_SETTINGS: Settings = {
  setupDone: false,
  enabled: { water: true, food: true, workouts: true, habits: true },
  waterGoalMl: 2000,
  weekStartsOn: 0,
  waterReminder: { enabled: false, intervalMin: 120, start: '09:00', end: '19:00' },
  defaultWorkoutGoal: 3,
};

export function emptyData(): AppData {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS, enabled: { ...DEFAULT_SETTINGS.enabled }, waterReminder: { ...DEFAULT_SETTINGS.waterReminder } },
    water: [],
    meals: [],
    plans: [],
    sessions: [],
    workoutGoals: {},
    habits: [],
    habitLogs: [],
    firedReminders: {},
  };
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
