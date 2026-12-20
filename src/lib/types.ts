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
  kcalGoal?: number;
  proteinGoal?: number;
}

export interface WaterEntry {
  id: string;
  at: number; // epoch ms
  ml: number;
}

export type MealLabel = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface FoodItem {
  name: string;
  brand?: string;
  code?: string; // barcode, when it came from Open Food Facts
  grams: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MealEntry {
  id: string;
  at: number;
  label?: MealLabel;
  description: string;
  photoId?: string;
  foods?: FoodItem[];
  /** Calories typed in by hand, used when no foods are attached. */
  manualKcal?: number;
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

/** 'do' habits are checked off; 'avoid' habits count clean days (sugar-free, no smoking). */
export type HabitKind = 'do' | 'avoid';

export interface Habit {
  id: string;
  name: string;
  icon?: string;
  frequency: HabitFrequency;
  quantity?: { target: number; unit: string };
  reminderTime?: HHMM;
  status: HabitStatus;
  createdAt: number;
  kind?: HabitKind;
  /** For 'avoid' habits: the first clean day. */
  startDate?: ISODate;
  /** For 'avoid' habits: days the habit was broken. */
  slips?: ISODate[];
}

export type LifeArea = 'body' | 'food' | 'sleep' | 'mind' | 'money' | 'work' | 'people' | 'growth';

export interface Goal {
  id: string;
  title: string;
  area: LifeArea;
  year: number;
  habitId?: string;
  done?: boolean;
  doneAt?: number;
  createdAt: number;
}

export interface CalEvent {
  id: string;
  title: string;
  date: ISODate; // first occurrence
  start?: HHMM;
  end?: HHMM;
  repeatDays?: number[]; // weekdays 0-6; repeats weekly from `date`
  repeatUntil?: ISODate;
  createdAt: number;
}

export interface ExternalEvent {
  id: string;
  calendarId: string;
  calendarName: string;
  title: string;
  date: ISODate;
  start?: HHMM;
  end?: HHMM;
  allDay: boolean;
  link?: string;
  color?: string;
}

export interface GoogleCalendarInfo {
  id: string;
  name: string;
  color?: string;
  selected: boolean;
}

export interface GoogleSync {
  clientId?: string;
  calendars: GoogleCalendarInfo[];
  events: ExternalEvent[];
  lastSync?: number;
  connected?: boolean;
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
  goals: Goal[];
  lifeWheel: Record<string, Partial<Record<LifeArea, number>>>; // keyed by year
  events: CalEvent[];
  google: GoogleSync;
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
    goals: [],
    lifeWheel: {},
    events: [],
    google: { calendars: [], events: [] },
  };
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
