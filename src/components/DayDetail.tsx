import { Check, SkipForward, Clock, Droplets } from 'lucide-react';
import { useStore } from '../lib/store';
import type { ISODate, WorkoutSession } from '../lib/types';
import { combine, formatTimeHHMM, toHHMM, formatLongDate, relativeDay } from '../lib/dates';
import { agendaFor, habitsDueOn, mealsForDay, sessionsForDay, waterEntriesForDay, waterTotalForDay } from '../lib/selectors';
import { MealRow } from './FoodSheets';
import { HabitRow } from './HabitRow';
import { Sheet } from './ui';
import { useToday } from '../lib/hooks';

export function SessionRow({ s, onClick }: { s: WorkoutSession; onClick: () => void }) {
  return (
    <button className="entry" onClick={onClick}>
      <span
        className="checkbox"
        aria-hidden="true"
        role="presentation"
        style={s.status === 'done' ? { background: 'var(--berry)', borderColor: 'var(--berry)' } : s.status === 'skipped' ? { borderStyle: 'dashed' } : undefined}
      >
        {s.status === 'done' ? <Check size={18} strokeWidth={3} /> : s.status === 'skipped' ? <SkipForward size={14} color="var(--faint)" /> : null}
      </span>
      <span className="grow stack-sm" style={{ gap: 2 }}>
        <span className={`ellipsis ${s.status === 'skipped' ? 'done-text' : ''}`} style={{ fontWeight: 600 }}>
          {s.name}
        </span>
        <span className="small muted row" style={{ gap: 6 }}>
          {s.time ? (
            <>
              <Clock size={12} /> {formatTimeHHMM(s.time)}
            </>
          ) : s.status === 'done' ? (
            'Completed'
          ) : s.status === 'skipped' ? (
            'Skipped'
          ) : (
            'Any time'
          )}
          {s.durationMin ? ` · ${s.durationMin} min` : ''}
        </span>
      </span>
    </button>
  );
}

export function DayDetail({ date }: { date: ISODate }) {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const today = useToday();
  const en = data.settings.enabled;
  const future = date > today;
  const sessions = sessionsForDay(data, date);
  const meals = mealsForDay(data, date);
  const water = waterTotalForDay(data, date);
  const drinks = waterEntriesForDay(data, date).length;
  const habits = habitsDueOn(data, date);
  const calendar = agendaFor(data, date).filter((i) => i.kind !== 'workout');
  const nothing = sessions.length === 0 && meals.length === 0 && drinks === 0 && habits.length === 0 && calendar.length === 0;

  return (
    <div className="stack">
      {nothing ? (
        <p className="muted small">{future ? 'Nothing planned yet.' : 'Nothing recorded on this day.'}</p>
      ) : null}
      {calendar.length > 0 ? (
        <section className="stack-sm">
          <span className="eyebrow">Calendar</span>
          <div>
            {calendar.map((i) => (
              <button
                key={i.id}
                className="entry"
                onClick={() =>
                  openSheet(i.kind === 'google' ? { kind: 'event', googleId: i.refId, date } : { kind: 'event', eventId: i.refId, date })
                }
              >
                <span className="entry-time">{i.start ? formatTimeHHMM(i.start) : 'All day'}</span>
                <span className="grow ellipsis" style={{ fontWeight: 600 }}>
                  {i.title}
                </span>
                {i.kind === 'google' ? <span className="agenda-tag k-google" style={i.color ? { ['--gc' as string]: i.color } : undefined}>{i.calendarName || 'Google'}</span> : null}
              </button>
            ))}
          </div>
        </section>
      ) : null}
      {en.workouts && sessions.length > 0 ? (
        <section className="stack-sm">
          <span className="eyebrow">Workouts</span>
          <div>
            {sessions.map((s) => (
              <SessionRow key={s.id} s={s} onClick={() => openSheet({ kind: 'session', sessionId: s.id })} />
            ))}
          </div>
        </section>
      ) : null}
      {en.water && drinks > 0 ? (
        <section className="stack-sm">
          <span className="eyebrow">Water</span>
          <div className="row">
            <Droplets size={18} color="var(--water-deep)" />
            <span className="tabular">
              {water} of {data.settings.waterGoalMl} mL
            </span>
            {water >= data.settings.waterGoalMl ? (
              <span className="pill pill-ok">
                <Check size={12} /> Goal reached
              </span>
            ) : null}
            <span className="small muted">
              · {drinks} drink{drinks === 1 ? '' : 's'}
            </span>
          </div>
        </section>
      ) : null}
      {en.food && meals.length > 0 ? (
        <section className="stack-sm">
          <span className="eyebrow">Meals</span>
          <div>
            {meals.map((m) => (
              <MealRow key={m.id} meal={m} onClick={() => openSheet({ kind: 'meal', mealId: m.id })} />
            ))}
          </div>
        </section>
      ) : null}
      {en.habits && habits.length > 0 ? (
        <section className="stack-sm">
          <span className="eyebrow">Habits</span>
          <div>
            {habits.map((h) => (
              <HabitRow key={h.id} habit={h} date={date} />
            ))}
          </div>
        </section>
      ) : null}
      <div className="wrap">
        {en.food && !future ? (
          <button className="btn btn-outline btn-sm" onClick={() => openSheet({ kind: 'meal', initialAt: date === today ? Date.now() : combine(date, toHHMM(Date.now())) })}>
            Log a meal
          </button>
        ) : null}
        {en.workouts && !future ? (
          <button className="btn btn-outline btn-sm" onClick={() => openSheet({ kind: 'log-workout', initialDate: date })}>
            Log a workout
          </button>
        ) : null}
        {en.workouts && date >= today ? (
          <button className="btn btn-outline btn-sm" onClick={() => openSheet({ kind: 'schedule', initialDate: date })}>
            Schedule a workout
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function DaySheet({ date, onClose }: { date: ISODate; onClose: () => void }) {
  const today = useToday();
  return (
    <Sheet title={relativeDay(date, today)} onClose={onClose}>
      <p className="small muted" style={{ marginTop: -8 }}>
        {formatLongDate(date)}
      </p>
      <DayDetail date={date} />
    </Sheet>
  );
}
