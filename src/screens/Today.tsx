import { Settings as SettingsIcon, Plus, Check, Undo2, ChevronRight, CalendarPlus } from 'lucide-react';
import { useStore } from '../lib/store';
import { formatLongDate, formatTimeHHMM, relativeDay } from '../lib/dates';
import {
  completedThisWeek,
  habitsDueOn,
  mealsForDay,
  nextScheduledSession,
  sessionsForDay,
  waterEntriesForDay,
  waterTotalForDay,
  weekKey,
  workoutGoalForWeek,
} from '../lib/selectors';
import { useNow } from '../lib/hooks';
import { todayISO } from '../lib/dates';
import { WaterGlass, Sprout } from '../components/illustrations';
import { MealRow } from '../components/FoodSheets';
import { HabitRow } from '../components/HabitRow';
import { SessionRow } from '../components/DayDetail';
import { Bar } from '../components/ui';

export function TodayScreen() {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const setTab = useStore((s) => s.setTab);
  const addWater = useStore((s) => s.addWater);
  const removeWater = useStore((s) => s.removeWater);
  const undoLastWater = useStore((s) => s.undoLastWater);
  const completeSession = useStore((s) => s.completeSession);
  const uncompleteSession = useStore((s) => s.uncompleteSession);
  const toast = useStore((s) => s.toast);
  const now = useNow(30000);
  const today = todayISO(now);
  const en = data.settings.enabled;

  const next = en.workouts ? nextScheduledSession(data, today, now) : null;
  const waterTotal = waterTotalForDay(data, today);
  const waterGoal = data.settings.waterGoalMl;
  const waterEntries = waterEntriesForDay(data, today);
  const meals = mealsForDay(data, today);
  const ws = weekKey(data, today);
  const done = completedThisWeek(data, ws).length;
  const goal = workoutGoalForWeek(data, ws);
  const todaysSessions = sessionsForDay(data, today);
  const habitsDue = habitsDueOn(data, today);
  const brandNew = data.water.length === 0 && data.meals.length === 0 && data.sessions.length === 0 && data.habits.length === 0;

  function quickWater(ml: number) {
    const id = addWater(ml);
    toast(`Added ${ml} mL`, 'Undo', () => removeWater(id));
  }

  const workoutsLeft = Math.max(0, goal - done);

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <span className="eyebrow">Today</span>
          <h1>{formatLongDate(today)}</h1>
        </div>
        <button className="icon-btn" aria-label="Settings" onClick={() => openSheet({ kind: 'settings' })}>
          <SettingsIcon size={20} />
        </button>
      </header>

      {brandNew ? (
        <div className="card card-soft" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Sprout />
          <h2>Your journal is empty, and that is a fine place to start.</h2>
          <p className="muted small">Log a glass of water, write down a meal, or plan one workout for this week.</p>
        </div>
      ) : null}

      {next ? (
        <div className="card hero-next">
          <span className="eyebrow">Up next</span>
          <div className="row-between">
            <div className="grow">
              <h2>{next.name}</h2>
              <p className="muted small">
                {relativeDay(next.date, today)}
                {next.time ? ` · ${formatTimeHHMM(next.time)}` : ''}
                {next.date === today && next.time && next.time < formatHHMMNow(now) ? ' · still open' : ''}
              </p>
            </div>
          </div>
          <div className="row">
            <button className="btn btn-primary grow" onClick={() => openSheet({ kind: 'session', sessionId: next.id })}>
              View workout
            </button>
            <button
              className="btn btn-secondary grow"
              onClick={() => {
                completeSession(next.id);
                toast(`${next.name} marked done`, 'Undo', () => uncompleteSession(next.id));
              }}
            >
              <Check size={18} /> Mark done
            </button>
          </div>
        </div>
      ) : en.workouts && !brandNew ? (
        <div className="card card-soft row-between">
          <div>
            <span className="eyebrow">Up next</span>
            <p className="small muted">Nothing scheduled. {workoutsLeft > 0 ? `${workoutsLeft} more workout${workoutsLeft === 1 ? '' : 's'} to reach this week's goal.` : 'Weekly goal reached.'}</p>
          </div>
          <button className="btn btn-sm btn-secondary" onClick={() => openSheet({ kind: 'schedule' })}>
            <CalendarPlus size={16} /> Plan
          </button>
        </div>
      ) : null}

      {en.water ? (
        <section className="card">
          <div className="card-head">
            <h2>Water</h2>
            <button className="link-btn row" style={{ gap: 2 }} onClick={() => openSheet({ kind: 'water-history' })}>
              History <ChevronRight size={16} />
            </button>
          </div>
          <div className="glass-wrap">
            <WaterGlass fill={waterGoal > 0 ? waterTotal / waterGoal : 0} />
            <div className="grow stack-sm">
              <div className="big-num">{waterTotal.toLocaleString()}</div>
              <div className="muted small">of {waterGoal.toLocaleString()} mL</div>
              <Bar value={waterTotal} max={waterGoal} variant="water" />
              <div className="small muted">
                {waterTotal >= waterGoal
                  ? 'Goal reached. Nicely done.'
                  : `${(waterGoal - waterTotal).toLocaleString()} mL to go`}
              </div>
            </div>
          </div>
          <div className="water-quick">
            <button className="btn btn-primary" onClick={() => quickWater(250)}>
              <Plus size={16} /> 250 mL
            </button>
            <button className="btn btn-primary" onClick={() => quickWater(500)}>
              <Plus size={16} /> 500 mL
            </button>
            <button className="btn btn-secondary" onClick={() => openSheet({ kind: 'water-custom' })}>
              Custom
            </button>
          </div>
          {waterEntries.length > 0 ? (
            <button
              className="btn btn-ghost btn-sm"
              style={{ alignSelf: 'flex-start' }}
              onClick={() => {
                const last = waterEntries[waterEntries.length - 1];
                if (undoLastWater(today)) toast(`Removed ${last.ml} mL`, 'Undo', () => addWater(last.ml, last.at));
              }}
            >
              <Undo2 size={16} /> Undo last drink
            </button>
          ) : null}
        </section>
      ) : null}

      {en.food ? (
        <section className="card">
          <div className="card-head">
            <h2>Food journal</h2>
            <button className="link-btn row" style={{ gap: 2 }} onClick={() => openSheet({ kind: 'food-history' })}>
              History <ChevronRight size={16} />
            </button>
          </div>
          {meals.length === 0 ? (
            <p className="muted small">No meals yet today.</p>
          ) : (
            <div>
              {meals.map((m) => (
                <MealRow key={m.id} meal={m} onClick={() => openSheet({ kind: 'meal', mealId: m.id })} />
              ))}
            </div>
          )}
          <button className="btn btn-primary btn-block" onClick={() => openSheet({ kind: 'meal' })}>
            <Plus size={16} /> Log a meal
          </button>
        </section>
      ) : null}

      {en.workouts ? (
        <section className="card">
          <div className="card-head">
            <h2>Workouts</h2>
            <button className="pill pill-berry tabular" onClick={() => setTab('week')}>
              {done} of {goal} this week
            </button>
          </div>
          {todaysSessions.length === 0 ? (
            <p className="muted small">
              {workoutsLeft === 0 ? 'Weekly goal reached. Anything extra is a bonus.' : `${workoutsLeft} more workout${workoutsLeft === 1 ? '' : 's'} to reach your weekly goal.`}
            </p>
          ) : (
            <div>
              {todaysSessions.map((s) => (
                <SessionRow key={s.id} s={s} onClick={() => openSheet({ kind: 'session', sessionId: s.id })} />
              ))}
            </div>
          )}
          <div className="row">
            <button className="btn btn-primary grow" onClick={() => openSheet({ kind: 'log-workout' })}>
              <Plus size={16} /> Log a workout
            </button>
            <button className="btn btn-secondary grow" onClick={() => openSheet({ kind: 'schedule' })}>
              Schedule
            </button>
          </div>
        </section>
      ) : null}

      {en.habits ? (
        <section className="card">
          <div className="card-head">
            <h2>Habits</h2>
            <button className="link-btn row" style={{ gap: 2 }} onClick={() => setTab('habits')}>
              Manage <ChevronRight size={16} />
            </button>
          </div>
          {habitsDue.length === 0 ? (
            <div className="stack-sm">
              <p className="muted small">{data.habits.some((h) => h.status === 'active') ? 'Nothing due today.' : 'No habits yet.'}</p>
              {!data.habits.some((h) => h.status === 'active') ? (
                <button className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => setTab('habits')}>
                  Add a habit
                </button>
              ) : null}
            </div>
          ) : (
            <div>
              {habitsDue.map((h) => (
                <HabitRow key={h.id} habit={h} date={today} />
              ))}
            </div>
          )}
        </section>
      ) : null}

      {!en.water && !en.food && !en.workouts && !en.habits ? (
        <div className="empty">
          <p>Every area is hidden. Turn some on in settings.</p>
          <button className="btn btn-primary btn-sm" onClick={() => openSheet({ kind: 'settings' })}>
            Open settings
          </button>
        </div>
      ) : null}
    </div>
  );
}

function formatHHMMNow(now: number): string {
  const d = new Date(now);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
