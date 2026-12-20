import { create } from 'zustand';
import type {
  AppData,
  Area,
  CalEvent,
  Goal,
  GoogleSync,
  LifeArea,
  Habit,
  HabitFrequency,
  ISODate,
  MealEntry,
  Settings,
  WaterReminder,
  WorkoutPlan,
  WorkoutSession,
} from './types';
import { emptyData, uid } from './types';
import { loadData, saveData, deletePhoto, clearAll } from './persist';
import { todayISO, toISODate } from './dates';
import { pruneFired } from './reminders';
import { pushSheetEntry, popSheetEntries } from './backNav';

export type Tab = 'today' | 'week' | 'habits' | 'goals';

export type Sheet =
  | { kind: 'meal'; mealId?: string; initialAt?: number }
  | { kind: 'water-custom' }
  | { kind: 'water-history' }
  | { kind: 'food-history' }
  | { kind: 'schedule'; sessionId?: string; initialDate?: ISODate; planId?: string }
  | { kind: 'log-workout'; sessionId?: string; initialDate?: ISODate }
  | { kind: 'session'; sessionId: string }
  | { kind: 'plans' }
  | { kind: 'plan'; planId?: string }
  | {
      kind: 'habit';
      habitId?: string;
      suggestion?: { name: string; icon: string; frequency: HabitFrequency; quantity?: { target: number; unit: string } };
    }
  | { kind: 'habit-amount'; habitId: string; date: ISODate }
  | { kind: 'week-goal'; weekStart: ISODate }
  | { kind: 'settings' }
  | { kind: 'day'; date: ISODate }
  | { kind: 'quick-add'; date?: ISODate; start?: string }
  | { kind: 'event'; eventId?: string; googleId?: string; date?: ISODate }
  | { kind: 'goal'; goalId?: string; year: number; suggestion?: { title: string; area: LifeArea } }
  | { kind: 'wheel'; year: number; area: LifeArea }
  | { kind: 'medals' };

export interface Toast {
  id: string;
  text: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface State {
  data: AppData;
  hydrated: boolean;
  tab: Tab;
  sheets: Sheet[];
  toasts: Toast[];
  weekCursor: ISODate; // any day inside the week shown on My Week
  selectedDay: ISODate;

  // navigation
  setTab: (t: Tab) => void;
  openSheet: (s: Sheet) => void;
  closeSheet: () => void;
  closeAllSheets: () => void;
  toast: (text: string, actionLabel?: string, onAction?: () => void) => void;
  dismissToast: (id: string) => void;
  setWeekCursor: (d: ISODate) => void;
  setSelectedDay: (d: ISODate) => void;

  // settings
  updateSettings: (patch: Partial<Settings>) => void;
  setAreaEnabled: (area: Area, on: boolean) => void;
  setWaterReminder: (patch: Partial<WaterReminder>) => void;

  // water
  addWater: (ml: number, at?: number) => string;
  removeWater: (id: string) => void;
  undoLastWater: (day: ISODate) => boolean;

  // meals
  upsertMeal: (meal: Omit<MealEntry, 'id'> & { id?: string }) => string;
  deleteMeal: (id: string) => void;

  // plans
  upsertPlan: (plan: Omit<WorkoutPlan, 'id' | 'createdAt'> & { id?: string }) => string;
  deletePlan: (id: string) => void;

  // sessions
  upsertSession: (s: Omit<WorkoutSession, 'id' | 'createdAt'> & { id?: string }) => string;
  completeSession: (id: string, extra?: { durationMin?: number; notes?: string }) => void;
  uncompleteSession: (id: string) => void;
  skipSession: (id: string) => void;
  deleteSession: (id: string) => void;
  setWeekGoal: (weekStart: ISODate, goal: number) => void;

  // habits
  upsertHabit: (h: Omit<Habit, 'id' | 'createdAt' | 'status'> & { id?: string; status?: Habit['status'] }) => string;
  setHabitStatus: (id: string, status: Habit['status']) => void;
  deleteHabit: (id: string) => void;
  logHabit: (habitId: string, date: ISODate, amount?: number) => void;
  unlogHabit: (habitId: string, date: ISODate) => void;

  setHabitAmount: (habitId: string, date: ISODate, amount: number) => void;
  slipHabit: (habitId: string, date: ISODate) => void;
  unslipHabit: (habitId: string, date: ISODate) => void;

  // calendar
  upsertEvent: (e: Omit<CalEvent, 'id' | 'createdAt'> & { id?: string }) => string;
  deleteEvent: (id: string) => void;
  addSessions: (list: Omit<WorkoutSession, 'id' | 'createdAt'>[]) => string[];
  deleteSessions: (ids: string[]) => void;
  setGoogle: (patch: Partial<GoogleSync>) => void;

  // goals
  upsertGoal: (g: Omit<Goal, 'id' | 'createdAt'> & { id?: string }) => string;
  deleteGoal: (id: string) => void;
  toggleGoal: (id: string) => void;
  setWheel: (year: number, area: LifeArea, value: number) => void;

  // reminders
  markFired: (keys: string[]) => void;

  // data
  resetAll: () => Promise<void>;
  importData: (d: AppData) => void;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleSave(data: AppData) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    void saveData(data);
  }, 150);
}

export const useStore = create<State>((set, get) => {
  const update = (fn: (d: AppData) => AppData) => {
    const next = fn(get().data);
    set({ data: next });
    scheduleSave(next);
  };

  return {
    data: emptyData(),
    hydrated: false,
    tab: 'today',
    sheets: [],
    toasts: [],
    weekCursor: todayISO(),
    selectedDay: todayISO(),

    setTab: (tab) => {
      popSheetEntries(get().sheets.length);
      set({ tab, sheets: [] });
    },
    openSheet: (s) => {
      pushSheetEntry();
      set({ sheets: [...get().sheets, s] });
    },
    closeSheet: () => {
      if (!get().sheets.length) return;
      popSheetEntries(1);
      set({ sheets: get().sheets.slice(0, -1) });
    },
    closeAllSheets: () => {
      popSheetEntries(get().sheets.length);
      set({ sheets: [] });
    },
    toast: (text, actionLabel, onAction) => {
      const id = uid();
      set({ toasts: [...get().toasts.slice(-1), { id, text, actionLabel, onAction }] });
      setTimeout(() => get().dismissToast(id), 6000);
    },
    dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
    setWeekCursor: (d) => set({ weekCursor: d }),
    setSelectedDay: (d) => set({ selectedDay: d }),

    updateSettings: (patch) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
    setAreaEnabled: (area, on) =>
      update((d) => ({ ...d, settings: { ...d.settings, enabled: { ...d.settings.enabled, [area]: on } } })),
    setWaterReminder: (patch) =>
      update((d) => ({ ...d, settings: { ...d.settings, waterReminder: { ...d.settings.waterReminder, ...patch } } })),

    addWater: (ml, at = Date.now()) => {
      const id = uid();
      update((d) => ({ ...d, water: [...d.water, { id, at, ml }] }));
      return id;
    },
    removeWater: (id) => update((d) => ({ ...d, water: d.water.filter((w) => w.id !== id) })),
    undoLastWater: (day) => {
      const todays = get()
        .data.water.filter((w) => toISODate(w.at) === day)
        .sort((a, b) => a.at - b.at);
      const last = todays[todays.length - 1];
      if (!last) return false;
      get().removeWater(last.id);
      return true;
    },

    upsertMeal: (meal) => {
      const id = meal.id || uid();
      update((d) => {
        const existing = d.meals.find((m) => m.id === id);
        const next: MealEntry = { ...(existing || {}), ...meal, id } as MealEntry;
        if (existing && existing.photoId && existing.photoId !== next.photoId) void deletePhoto(existing.photoId);
        return { ...d, meals: existing ? d.meals.map((m) => (m.id === id ? next : m)) : [...d.meals, next] };
      });
      return id;
    },
    deleteMeal: (id) =>
      update((d) => {
        const m = d.meals.find((x) => x.id === id);
        if (m?.photoId) void deletePhoto(m.photoId);
        return { ...d, meals: d.meals.filter((x) => x.id !== id) };
      }),

    upsertPlan: (plan) => {
      const id = plan.id || uid();
      update((d) => {
        const existing = d.plans.find((p) => p.id === id);
        const next: WorkoutPlan = { createdAt: existing?.createdAt || Date.now(), ...plan, id };
        return { ...d, plans: existing ? d.plans.map((p) => (p.id === id ? next : p)) : [...d.plans, next] };
      });
      return id;
    },
    deletePlan: (id) => update((d) => ({ ...d, plans: d.plans.filter((p) => p.id !== id) })),

    upsertSession: (s) => {
      const id = s.id || uid();
      update((d) => {
        const existing = d.sessions.find((x) => x.id === id);
        const next: WorkoutSession = { createdAt: existing?.createdAt || Date.now(), ...s, id };
        return { ...d, sessions: existing ? d.sessions.map((x) => (x.id === id ? next : x)) : [...d.sessions, next] };
      });
      return id;
    },
    completeSession: (id, extra) =>
      update((d) => ({
        ...d,
        sessions: d.sessions.map((s) =>
          s.id === id && s.status !== 'done'
            ? { ...s, status: 'done', completedAt: Date.now(), ...(extra || {}) }
            : s,
        ),
      })),
    uncompleteSession: (id) =>
      update((d) => ({
        ...d,
        sessions: d.sessions.map((s) => (s.id === id ? { ...s, status: 'scheduled', completedAt: undefined } : s)),
      })),
    skipSession: (id) =>
      update((d) => ({ ...d, sessions: d.sessions.map((s) => (s.id === id ? { ...s, status: 'skipped' } : s)) })),
    deleteSession: (id) => update((d) => ({ ...d, sessions: d.sessions.filter((s) => s.id !== id) })),
    setWeekGoal: (weekStart, goal) =>
      update((d) => ({ ...d, workoutGoals: { ...d.workoutGoals, [weekStart]: Math.max(0, Math.round(goal)) } })),

    upsertHabit: (h) => {
      const id = h.id || uid();
      update((d) => {
        const existing = d.habits.find((x) => x.id === id);
        const next: Habit = {
          ...h,
          id,
          createdAt: existing?.createdAt || Date.now(),
          status: h.status || existing?.status || 'active',
        };
        return { ...d, habits: existing ? d.habits.map((x) => (x.id === id ? next : x)) : [...d.habits, next] };
      });
      return id;
    },
    setHabitStatus: (id, status) =>
      update((d) => ({ ...d, habits: d.habits.map((h) => (h.id === id ? { ...h, status } : h)) })),
    deleteHabit: (id) =>
      update((d) => ({
        ...d,
        habits: d.habits.filter((h) => h.id !== id),
        habitLogs: d.habitLogs.filter((l) => l.habitId !== id),
      })),
    logHabit: (habitId, date, amount) =>
      update((d) => {
        const existing = d.habitLogs.find((l) => l.habitId === habitId && l.date === date);
        if (existing) {
          return { ...d, habitLogs: d.habitLogs.map((l) => (l === existing ? { ...l, amount, at: Date.now() } : l)) };
        }
        return { ...d, habitLogs: [...d.habitLogs, { id: uid(), habitId, date, amount, at: Date.now() }] };
      }),
    unlogHabit: (habitId, date) =>
      update((d) => ({ ...d, habitLogs: d.habitLogs.filter((l) => !(l.habitId === habitId && l.date === date)) })),

    setHabitAmount: (habitId, date, amount) =>
      update((d) => {
        const rest = d.habitLogs.filter((l) => !(l.habitId === habitId && l.date === date));
        if (amount <= 0) return { ...d, habitLogs: rest };
        const existing = d.habitLogs.find((l) => l.habitId === habitId && l.date === date);
        return { ...d, habitLogs: [...rest, { id: existing?.id || uid(), habitId, date, amount, at: Date.now() }] };
      }),
    slipHabit: (habitId, date) =>
      update((d) => ({
        ...d,
        habits: d.habits.map((h) =>
          h.id === habitId ? { ...h, slips: [...new Set([...(h.slips || []), date])].sort() } : h,
        ),
      })),
    unslipHabit: (habitId, date) =>
      update((d) => ({
        ...d,
        habits: d.habits.map((h) => (h.id === habitId ? { ...h, slips: (h.slips || []).filter((x) => x !== date) } : h)),
      })),

    upsertEvent: (e) => {
      const id = e.id || uid();
      update((d) => {
        const existing = d.events.find((x) => x.id === id);
        const next: CalEvent = { ...e, id, createdAt: existing?.createdAt || Date.now() };
        return { ...d, events: existing ? d.events.map((x) => (x.id === id ? next : x)) : [...d.events, next] };
      });
      return id;
    },
    deleteEvent: (id) => update((d) => ({ ...d, events: d.events.filter((e) => e.id !== id) })),
    addSessions: (list) => {
      const now = Date.now();
      const withIds = list.map((s, i) => ({ ...s, id: uid(), createdAt: now + i }));
      update((d) => ({ ...d, sessions: [...d.sessions, ...withIds] }));
      return withIds.map((s) => s.id);
    },
    deleteSessions: (ids) => {
      const set = new Set(ids);
      update((d) => ({ ...d, sessions: d.sessions.filter((s) => !set.has(s.id)) }));
    },
    setGoogle: (patch) => update((d) => ({ ...d, google: { ...d.google, ...patch } })),

    upsertGoal: (g) => {
      const id = g.id || uid();
      update((d) => {
        const existing = d.goals.find((x) => x.id === id);
        const next: Goal = { ...g, id, createdAt: existing?.createdAt || Date.now() };
        return { ...d, goals: existing ? d.goals.map((x) => (x.id === id ? next : x)) : [...d.goals, next] };
      });
      return id;
    },
    deleteGoal: (id) => update((d) => ({ ...d, goals: d.goals.filter((g) => g.id !== id) })),
    toggleGoal: (id) =>
      update((d) => ({
        ...d,
        goals: d.goals.map((g) => (g.id === id ? { ...g, done: !g.done, doneAt: g.done ? undefined : Date.now() } : g)),
      })),
    setWheel: (year, area, value) =>
      update((d) => ({
        ...d,
        lifeWheel: { ...d.lifeWheel, [year]: { ...(d.lifeWheel[year] || {}), [area]: Math.max(0, Math.min(10, value)) } },
      })),

    markFired: (keys) =>
      update((d) => {
        const now = Date.now();
        const fired = pruneFired({ ...d.firedReminders }, now);
        for (const k of keys) fired[k] = now;
        return { ...d, firedReminders: fired };
      }),

    resetAll: async () => {
      if (saveTimer) clearTimeout(saveTimer);
      popSheetEntries(get().sheets.length);
      await clearAll();
      const fresh = emptyData();
      set({ data: fresh, sheets: [], tab: 'today' });
      await saveData(fresh);
    },
    importData: (d) => update(() => d),
  };
});

export async function hydrate() {
  const data = await loadData();
  useStore.setState({ data, hydrated: true });
}

// Small convenience hooks
export const useData = () => useStore((s) => s.data);
