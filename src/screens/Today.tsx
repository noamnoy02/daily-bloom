import { Settings as SettingsIcon, Plus, Check, Undo2, ChevronRight, CalendarPlus, Clock } from 'lucide-react';
import { useStore } from '../lib/store';
import { formatLongDate, formatTimeHHMM, relativeDay, toHHMM, todayISO } from '../lib/dates';
import {
  agendaFor,
  completedThisWeek,
  habitsDueOn,
  mealsForDay,
  nextScheduledSession,
  nextUpToday,
  sessionsForDay,
  waterEntriesForDay,
  waterTotalForDay,
  weekKey,
  workoutGoalForWeek,
  type AgendaItem,
} from '../lib/selectors';
import { dayTotals } from '../lib/food';
import { useNow } from '../lib/hooks';
import { WaterGlass, Sprout } from '../components/illustrations';
import { MealRow } from '../components/FoodSheets';
import { HabitRow } from '../components/HabitRow';
import { SessionRow } from '../components/DayDetail';
import { MedalsCard } from '../components/Medals';
import { Bar } from '../components/ui';

const GLASS_ML = 250;
const BOTTLE_ML = 500;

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
  const nowHHMM = toHHMM(now);
  const en = data.settings.enabled;

  const agenda = agendaFor(data, today);
  const upToday = nextUpToday(data, today, nowHHMM);
  const upLater = !upToday && en.workouts ? nextScheduledSession(data, today, now) : null;
  const waterTotal = waterTotalForDay(data, today);
  const waterGoal = data.settings.waterGoalMl;
  const waterEntries = waterEntriesForDay(data, today);
  const glasses = Math.round((waterTotal / GLASS_ML) * 10) / 10;
  const glassGoal = Math.max(1, Math.round(waterGoal / GLASS_ML));
  const meals = mealsForDay(data, today);
  const food = dayTotals(data, today);
  const ws = weekKey(data, today);
  const done = completedThisWeek(data, ws).length;
  const goal = workoutGoalForWeek(data, ws);
  const todaysSessions = sessionsForDay(data, today);
  const habitsDue = habitsDueOn(data, today);
  const brandNew =
    data.water.length === 0 && data.meals.length === 0 && data.sessions.length === 0 && data.habits.length === 0 && data.events.length === 0;
  const workoutsLeft = Math.max(0, goal - done);

  function quickWater(ml: number) {
    const id = addWater(ml);
    toast(`Added ${ml} mL`, 'Undo', () => removeWater(id));
  }

  function openItem(i: AgendaItem) {
    if (i.kind === 'workout') openSheet({ kind: 'session', sessionId: i.refId });
    else if (i.kind === 'event') openSheet({ kind: 'event', eventId: i.refId, date: i.date });
    else openSheet({ kind: 'event', googleId: i.refId, date: i.date });
  }

  return (
    <div className="screen masonry">
      <header className="screen-head span-all">
        <div>
          <span className="eyebrow">Today</span>
          <h1>{formatLongDate(today)}</h1>
        </div>
        <button className="icon-btn hide-wide" aria-label="Settings" onClick={() => openSheet({ kind: 'settings' })}>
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

      {upToday ? (
        <div className="card hero-next">
          <span className="eyebrow">Up next</span>
          <div>
            <h2>{upToday.title}</h2>
            <p className="muted small">
              {upToday.start ? `Today · ${formatTimeHHMM(upToday.start)}` : 'Today, any time'}
              {upToday.kind === 'google' && upToday.calendarName ? ` · ${upToday.calendarName}` : ''}
            </p>
          </div>
          {upToday.kind === 'workout' ? (
            <div className="row">
              <button className="btn btn-primary grow" onClick={() => openItem(upToday)}>
                View workout
              </button>
              <button
                className="btn btn-secondary grow"
                onClick={() => {
                  completeSession(upToday.refId);
                  toast(`${upToday.title} marked done`, 'Undo', () => uncompleteSession(upToday.refId));
                }}
              >
                <Check size={18} /> Mark done
              </button>
            </div>
          ) : (
            <button className="btn btn-primary" onClick={() => openItem(upToday)}>
              View details
            </button>
          )}
        </div>
      ) : upLater ? (
        <div className="card hero-next">
          <span className="eyebrow">Up next</span>
          <div>
            <h2>{upLater.name}</h2>
            <p className="muted small">
              {relativeDay(upLater.date, today)}
              {upLater.time ? ` · ${formatTimeHHMM(upLater.time)}` : ''}
            </p>
          </div>
          <button className="btn btn-primary" onClick={() => openSheet({ kind: 'session', sessionId: upLater.id })}>
            View workout
          </button>
        </div>
      ) : en.workouts && !brandNew ? (
        <div className="card card-soft row-between">
          <div>
            <span className="eyebrow">Up next</span>
            <p className="small muted">
              Nothing scheduled.{' '}
              {workoutsLeft > 0 ? `${workoutsLeft} more workout${workoutsLeft === 1 ? '' : 's'} to reach this week's goal.` : 'Weekly goal reached.'}
            </p>
          </div>
          <button className="btn btn-sm btn-secondary" onClick={() => openSheet({ kind: 'quick-add', date: today })}>
            <CalendarPlus size={16} /> Plan
          </button>
        </div>
      ) : null}

      {agenda.some((i) => i.kind !== 'workout') ? (
        <section className="card">
          <div className="card-head">
            <h2>Today's plan</h2>
            <button className="link-btn row" style={{ gap: 2 }} onClick={() => openSheet({ kind: 'quick-add', date: today })}>
              <Plus size={16} /> Add
            </button>
          </div>
          <div>
            {agenda.map((i) => (
              <button key={i.id} className="entry" onClick={() => openItem(i)}>
                <span className="entry-time">{i.start ? formatTimeHHMM(i.start) : 'All day'}</span>
                <span className={`grow ellipsis ${i.status === 'done' ? 'done-text' : ''}`} style={{ fontWeight: 600 }}>
                  {i.title}
                </span>
                <span className={`agenda-tag k-${i.kind}`} style={i.kind === 'google' && i.color ? { ['--gc' as string]: i.color } : undefined}>
                  {i.kind === 'workout' ? 'Workout' : i.kind === 'google' ? i.calendarName || 'Google' : 'Event'}
                </span>
              </button>
            ))}
          </div>
        </section>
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
              <div className="row" style={{ gap: 6, alignItems: 'baseline' }}>
                <span className="big-num">{glasses % 1 === 0 ? glasses : glasses.toFixed(1)}</span>
                <span className="muted">of {glassGoal} glasses</span>
              </div>
              <div className="muted small tabular">
                {waterTotal.toLocaleString()} of {waterGoal.toLocaleString()} mL
              </div>
              <Bar value={waterTotal} max={waterGoal} variant="water" />
              <div className="small muted">
                {waterTotal >= waterGoal ? 'Goal reached. Nicely done.' : `${(waterGoal - waterTotal).toLocaleString()} mL to go`}
              </div>
            </div>
          </div>
          <div className="water-quick">
            <button className="btn btn-primary" onClick={() => quickWater(GLASS_ML)} aria-label={`Add a glass, ${GLASS_ML} mL`}>
              <Plus size={16} /> Glass
            </button>
            <button className="btn btn-primary" onClick={() => quickWater(BOTTLE_ML)} aria-label={`Add a bottle, ${BOTTLE_ML} mL`}>
              <Plus size={16} /> Bottle
            </button>
            <button className="btn btn-secondary" onClick={() => openSheet({ kind: 'water-custom' })}>
              Custom
            </button>
          </div>
          <div className="row-between">
            <span className="tiny muted">
              Glass {GLASS_ML} mL · bottle {BOTTLE_ML} mL
            </span>
            {waterEntries.length > 0 ? (
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const last = waterEntries[waterEntries.length - 1];
                  if (undoLastWater(today)) toast(`Removed ${last.ml} mL`, 'Undo', () => addWater(last.ml, last.at));
                }}
              >
                <Undo2 size={16} /> Undo last
              </button>
            ) : null}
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

      {en.food ? (
        <section className="card">
          <div className="card-head">
            <h2>Food journal</h2>
            <button className="link-btn row" style={{ gap: 2 }} onClick={() => openSheet({ kind: 'food-history' })}>
              History <ChevronRight size={16} />
            </button>
          </div>
          {food.counted > 0 ? (
            <div className="stack-sm">
              <div className="row-between small">
                <span className="tabular">
                  <strong>{food.kcal.toLocaleString()}</strong>
                  {data.settings.kcalGoal ? ` of ${data.settings.kcalGoal.toLocaleString()}` : ''} kcal
                </span>
                <span className="muted tabular">
                  {food.protein}
                  {data.settings.proteinGoal ? ` of ${data.settings.proteinGoal}` : ''} g protein
                </span>
              </div>
              {data.settings.kcalGoal ? <Bar value={food.kcal} max={data.settings.kcalGoal} variant="rose" /> : null}
              {food.counted < food.meals ? (
                <span className="tiny muted">
                  From {food.counted} of {food.meals} meals. The others have no foods or calories added.
                </span>
              ) : null}
            </div>
          ) : null}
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
              {workoutsLeft === 0
                ? 'Weekly goal reached. Anything extra is a bonus.'
                : `${workoutsLeft} more workout${workoutsLeft === 1 ? '' : 's'} to reach your weekly goal.`}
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
            <button className="btn btn-secondary grow" onClick={() => openSheet({ kind: 'quick-add', date: today })}>
              <Clock size={16} /> Schedule
            </button>
          </div>
        </section>
      ) : null}

      <MedalsCard />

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
