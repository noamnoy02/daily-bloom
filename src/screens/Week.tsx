import { ChevronLeft, ChevronRight, Pencil, CalendarPlus, Plus, NotebookPen } from 'lucide-react';
import { useStore } from '../lib/store';
import { addDays, formatMonthDay, relativeDay, startOfWeek, todayISO, weekday, WEEKDAY_LETTER, formatLongDate } from '../lib/dates';
import { hasAnyActivity, waterGoalReached, weekSummary, mealsForDay, sessionsForDay } from '../lib/selectors';
import { useNow } from '../lib/hooks';
import { Notebook } from '../components/illustrations';
import { DayDetail, SessionRow } from '../components/DayDetail';
import { Bar, Dots } from '../components/ui';

export function WeekScreen() {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const weekCursor = useStore((s) => s.weekCursor);
  const setWeekCursor = useStore((s) => s.setWeekCursor);
  const selectedDay = useStore((s) => s.selectedDay);
  const setSelectedDay = useStore((s) => s.setSelectedDay);
  const now = useNow(30000);
  const today = todayISO(now);
  const en = data.settings.enabled;

  const weekStart = startOfWeek(weekCursor, data.settings.weekStartsOn);
  const thisWeekStart = startOfWeek(today, data.settings.weekStartsOn);
  const sum = weekSummary(data, weekStart, today);
  const weekEnd = addDays(weekStart, 6);
  const isThisWeek = weekStart === thisWeekStart;
  const weekLabel = isThisWeek ? 'This week' : weekStart === addDays(thisWeekStart, 7) ? 'Next week' : weekStart === addDays(thisWeekStart, -7) ? 'Last week' : 'Week';
  const selected = sum.days.includes(selectedDay) ? selectedDay : isThisWeek ? today : weekStart;

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <span className="eyebrow">{weekLabel}</span>
          <h1>My Week</h1>
          <p className="muted small">
            {formatMonthDay(weekStart)} to {formatMonthDay(weekEnd)}
          </p>
        </div>
        <Notebook size={60} />
      </header>

      <div className="card" style={{ gap: 10 }}>
        <div className="row-between">
          <button className="icon-btn icon-btn-plain" aria-label="Previous week" onClick={() => setWeekCursor(addDays(weekStart, -7))}>
            <ChevronLeft size={22} />
          </button>
          {!isThisWeek ? (
            <button
              className="link-btn"
              onClick={() => {
                setWeekCursor(today);
                setSelectedDay(today);
              }}
            >
              Back to this week
            </button>
          ) : (
            <span className="small muted">Tap a day to see its details</span>
          )}
          <button className="icon-btn icon-btn-plain" aria-label="Next week" onClick={() => setWeekCursor(addDays(weekStart, 7))}>
            <ChevronRight size={22} />
          </button>
        </div>
        <div className="strip" role="tablist" aria-label="Days of the week">
          {sum.days.map((d) => {
            const isToday = d === today;
            const future = d > today;
            const sessions = sessionsForDay(data, d);
            const hasDone = sessions.some((s) => s.status === 'done');
            const hasPlanned = sessions.some((s) => s.status === 'scheduled');
            const hasMeal = mealsForDay(data, d).length > 0;
            const water = waterGoalReached(data, d);
            return (
              <button
                key={d}
                role="tab"
                aria-selected={selected === d}
                className={`strip-day ${isToday ? 'today' : ''} ${selected === d ? 'selected' : ''} ${future ? 'future' : ''}`}
                onClick={() => setSelectedDay(d)}
              >
                <span className="l">{WEEKDAY_LETTER[weekday(d)]}</span>
                <span className="n">{Number(d.slice(8))}</span>
                <span className="marks" aria-hidden="true">
                  {hasDone ? <i className="ok" /> : hasPlanned ? <i /> : null}
                  {hasMeal ? <i /> : null}
                  {water ? <i className="ok" /> : null}
                  {!hasDone && !hasPlanned && !hasMeal && !water && hasAnyActivity(data, d) ? <i /> : null}
                </span>
              </button>
            );
          })}
        </div>
        <div className="divider" />
        <div className="row-between">
          <h3>{relativeDay(selected, today)}</h3>
          <span className="small muted">{formatLongDate(selected)}</span>
        </div>
        <DayDetail date={selected} />
      </div>

      {en.workouts ? (
        <section className="card">
          <div className="card-head">
            <h2>Workouts</h2>
            <button className="link-btn row" style={{ gap: 4 }} onClick={() => openSheet({ kind: 'week-goal', weekStart })}>
              <Pencil size={14} /> Goal
            </button>
          </div>
          <div className="row-between">
            <span className="big-num">
              {sum.workoutsDone} <span className="muted" style={{ fontSize: 18, fontWeight: 600 }}>of {sum.workoutGoal}</span>
            </span>
            <span className="small muted" style={{ textAlign: 'right' }}>
              {sum.workoutsDone >= sum.workoutGoal
                ? 'Weekly goal reached'
                : `${sum.workoutGoal - sum.workoutsDone} more to reach your goal`}
            </span>
          </div>
          <Bar value={sum.workoutsDone} max={sum.workoutGoal} />
          {sum.upcoming.length > 0 ? (
            <div className="stack-sm">
              <span className="eyebrow">Upcoming</span>
              <div>
                {sum.upcoming.map((s) => (
                  <div key={s.id} className="row" style={{ gap: 0 }}>
                    <span className="small muted" style={{ minWidth: 76 }}>
                      {relativeDay(s.date, today)}
                    </span>
                    <div className="grow">
                      <SessionRow s={s} onClick={() => openSheet({ kind: 'session', sessionId: s.id })} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : weekEnd >= today ? (
            <p className="small muted">Nothing scheduled for the rest of the week yet.</p>
          ) : null}
          <div className="row">
            <button className="btn btn-primary grow" onClick={() => openSheet({ kind: 'schedule', initialDate: selected >= today ? selected : today })}>
              <CalendarPlus size={16} /> Schedule
            </button>
            <button className="btn btn-secondary grow" onClick={() => openSheet({ kind: 'log-workout', initialDate: selected <= today ? selected : today })}>
              <Plus size={16} /> Log
            </button>
            <button className="btn btn-outline" onClick={() => openSheet({ kind: 'plans' })} aria-label="My plans">
              <NotebookPen size={18} />
            </button>
          </div>
        </section>
      ) : null}

      {en.water || en.food ? (
        <div className="stats">
          {en.water ? (
            <div className="stat">
              {sum.waterDaysCounted === 0 ? (
                <>
                  <span className="v muted">–</span>
                  <span className="k">water days are counted once the week starts</span>
                </>
              ) : (
                <>
                  <span className="v">
                    {sum.waterDaysReached}
                    <span className="muted" style={{ fontSize: 15 }}> / {sum.waterDaysCounted}</span>
                  </span>
                  <span className="k">days you reached your water goal</span>
                </>
              )}
            </div>
          ) : null}
          {en.food ? (
            <div className="stat">
              <span className="v">{sum.mealDays}</span>
              <span className="k">days with meal entries</span>
            </div>
          ) : null}
        </div>
      ) : null}

      {en.habits && sum.habits.length > 0 ? (
        <section className="card">
          <h2>Habits</h2>
          <div>
            {sum.habits.map(({ habit, done, target }) => (
              <div className="check-row" key={habit.id}>
                <span className="grow stack-sm" style={{ gap: 2 }}>
                  <span style={{ fontWeight: 600 }}>
                    {habit.icon ? habit.icon + ' ' : ''}
                    {habit.name}
                    {habit.status !== 'active' ? <span className="pill" style={{ marginLeft: 6 }}>{habit.status}</span> : null}
                  </span>
                  <span className="small muted">
                    {done} of {target} {habit.frequency.type === 'weekly' ? 'this week' : 'planned days'}
                  </span>
                </span>
                <Dots done={done} total={target} />
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
