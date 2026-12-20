import { useEffect } from 'react';
import { Sun, CalendarDays, Sparkles, Target, Settings as SettingsIcon } from 'lucide-react';
import { useStore, hydrate, type Tab } from './lib/store';
import { dueNow } from './lib/reminders';
import { onBackPressed } from './lib/backNav';
import { showSystemNotification } from './lib/notify';
import { TodayScreen } from './screens/Today';
import { WeekScreen } from './screens/Week';
import { HabitsScreen } from './screens/Habits';
import { Onboarding } from './screens/Onboarding';
import { Toasts } from './components/ui';
import { BloomMark } from './components/illustrations';
import { MealSheet, FoodHistorySheet } from './components/FoodSheets';
import { WaterCustomSheet, WaterHistorySheet } from './components/WaterSheets';
import { ScheduleSheet, LogWorkoutSheet, SessionSheet, PlansSheet, PlanSheet, WeekGoalSheet } from './components/WorkoutSheets';
import { HabitSheet, HabitAmountSheet } from './components/HabitSheets';
import { DaySheet } from './components/DayDetail';
import { SettingsSheet } from './components/SettingsSheet';
import { QuickAddSheet, EventSheet } from './components/CalendarSheets';
import { GoalsScreen, GoalSheet, WheelSheet } from './components/Goals';
import { MedalsSheet } from './components/Medals';

const TABS: { id: Tab; label: string; icon: JSX.Element }[] = [
  { id: 'today', label: 'Today', icon: <Sun size={22} /> },
  { id: 'week', label: 'My Week', icon: <CalendarDays size={22} /> },
  { id: 'habits', label: 'Habits', icon: <Sparkles size={22} /> },
  { id: 'goals', label: 'Goals', icon: <Target size={22} /> },
];

function useReminders() {
  useEffect(() => {
    const check = () => {
      const s = useStore.getState();
      if (!s.hydrated || !s.data.settings.setupDone) return;
      const due = dueNow(s.data);
      if (!due.length) return;
      for (const r of due) {
        const shown = showSystemNotification(r.title, r.body, r.key);
        if (r.kind === 'water') {
          s.toast(`${r.title}. ${r.body}`, 'Add 250', () => {
            const st = useStore.getState();
            const id = st.addWater(250);
            st.toast('Added 250 mL', 'Undo', () => st.removeWater(id));
          });
        } else if (!shown) {
          s.toast(`${r.title}. ${r.body}`);
        }
      }
      s.markFired(due.map((r) => r.key));
    };
    check();
    const t = setInterval(check, 20000);
    const onVis = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
}

function SheetRouter() {
  const sheets = useStore((s) => s.sheets);
  const closeSheet = useStore((s) => s.closeSheet);
  if (!sheets.length) return null;
  const top = sheets[sheets.length - 1];
  const onClose = closeSheet;
  switch (top.kind) {
    case 'meal':
      return <MealSheet key={top.mealId || 'new'} mealId={top.mealId} initialAt={top.initialAt} onClose={onClose} />;
    case 'food-history':
      return <FoodHistorySheet onClose={onClose} />;
    case 'water-custom':
      return <WaterCustomSheet onClose={onClose} />;
    case 'water-history':
      return <WaterHistorySheet onClose={onClose} />;
    case 'schedule':
      return <ScheduleSheet key={top.sessionId || 'new'} sessionId={top.sessionId} initialDate={top.initialDate} planId={top.planId} onClose={onClose} />;
    case 'log-workout':
      return <LogWorkoutSheet key={top.sessionId || 'new'} sessionId={top.sessionId} initialDate={top.initialDate} onClose={onClose} />;
    case 'session':
      return <SessionSheet sessionId={top.sessionId} onClose={onClose} />;
    case 'plans':
      return <PlansSheet onClose={onClose} />;
    case 'plan':
      return <PlanSheet key={top.planId || 'new'} planId={top.planId} onClose={onClose} />;
    case 'habit':
      return <HabitSheet key={top.habitId || top.suggestion?.name || 'new'} habitId={top.habitId} suggestion={top.suggestion} onClose={onClose} />;
    case 'habit-amount':
      return <HabitAmountSheet habitId={top.habitId} date={top.date} onClose={onClose} />;
    case 'week-goal':
      return <WeekGoalSheet weekStart={top.weekStart} onClose={onClose} />;
    case 'settings':
      return <SettingsSheet onClose={onClose} />;
    case 'day':
      return <DaySheet date={top.date} onClose={onClose} />;
    case 'quick-add':
      return <QuickAddSheet key={`${top.date}-${top.start}`} date={top.date} start={top.start} onClose={onClose} />;
    case 'event':
      return <EventSheet key={top.eventId || top.googleId || 'new'} eventId={top.eventId} googleId={top.googleId} date={top.date} onClose={onClose} />;
    case 'goal':
      return <GoalSheet key={top.goalId || top.suggestion?.title || 'new'} goalId={top.goalId} year={top.year} suggestion={top.suggestion} onClose={onClose} />;
    case 'wheel':
      return <WheelSheet key={top.area} year={top.year} area={top.area} onClose={onClose} />;
    case 'medals':
      return <MedalsSheet onClose={onClose} />;
    default:
      return null;
  }
}

function Sidebar() {
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  const openSheet = useStore((s) => s.openSheet);
  return (
    <aside className="sidebar" aria-label="Main">
      <div className="brand">
        <BloomMark size={34} />
        <span>Daily Bloom</span>
      </div>
      <nav className="side-nav">
        {TABS.map((t) => (
          <button key={t.id} className="side-link" aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </nav>
      <button className="side-link" onClick={() => openSheet({ kind: 'settings' })}>
        <SettingsIcon size={22} />
        <span>Settings</span>
      </button>
    </aside>
  );
}

function TabBar() {
  const tab = useStore((s) => s.tab);
  const setTab = useStore((s) => s.setTab);
  return (
    <nav className="tabbar" aria-label="Main">
      <div className="tabbar-inner" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className="tab" onClick={() => setTab(t.id)}>
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

export default function App() {
  const hydrated = useStore((s) => s.hydrated);
  const setupDone = useStore((s) => s.data.settings.setupDone);
  const tab = useStore((s) => s.tab);
  const sheetsOpen = useStore((s) => s.sheets.length > 0);
  useEffect(() => {
    void hydrate();
  }, []);
  useEffect(
    () => onBackPressed(() => useStore.setState((s) => ({ sheets: s.sheets.slice(0, -1) }))),
    [],
  );
  useReminders();
  useEffect(() => {
    document.body.style.overflow = sheetsOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [sheetsOpen]);

  if (!hydrated) {
    return (
      <div className="splash">
        <BloomMark size={40} />
      </div>
    );
  }
  if (!setupDone) return <Onboarding />;

  return (
    <div className="app">
      <Sidebar />
      <main className="main">
        {tab === 'today' ? <TodayScreen /> : tab === 'week' ? <WeekScreen /> : tab === 'habits' ? <HabitsScreen /> : <GoalsScreen />}
      </main>
      <TabBar />
      <SheetRouter />
      <Toasts />
    </div>
  );
}
