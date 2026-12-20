import { useMemo, useState } from 'react';
import { Trash2, ExternalLink, Repeat, Dumbbell, CalendarDays } from 'lucide-react';
import { Sheet, Confirm, Switch } from './ui';
import { useStore } from '../lib/store';
import type { ISODate, WorkoutSession } from '../lib/types';
import { addDays, formatLongDate, formatTimeHHMM, relativeDay, weekday, WEEKDAY_LETTER, WEEKDAY_SHORT } from '../lib/dates';
import { parseQuickAdd } from '../lib/quickadd';
import { useToday } from '../lib/hooks';

const REPEAT_WEEKS = 8;

const EXAMPLES = ['dentist Tue 4pm', 'pilates every mon wed 8am', "mom's birthday dec 20", 'team call tomorrow 12:30-13:00'];

function describeDays(days: number[]): string {
  if (days.length === 7) return 'every day';
  if (days.join() === '1,2,3,4,5') return 'every weekday';
  return 'every ' + days.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

export function QuickAddSheet({ date, start, onClose }: { date?: ISODate; start?: string; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const upsertEvent = useStore((s) => s.upsertEvent);
  const addSessions = useStore((s) => s.addSessions);
  const deleteSessions = useStore((s) => s.deleteSessions);
  const deleteEvent = useStore((s) => s.deleteEvent);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const [text, setText] = useState('');
  const [asWorkoutOverride, setAsWorkoutOverride] = useState<boolean | null>(null);

  const parsed = useMemo(
    () =>
      parseQuickAdd(text, today, {
        weekStartsOn: data.settings.weekStartsOn,
        workoutNames: data.plans.map((p) => p.name),
      }),
    [text, today, data.settings.weekStartsOn, data.plans],
  );
  const finalDate = parsed.date || date || today;
  const finalStart = parsed.start || (parsed.date ? undefined : start);
  const asWorkout = data.settings.enabled.workouts && (asWorkoutOverride ?? parsed.isWorkout);
  const ready = parsed.title.length > 0;

  const workoutDates = useMemo(() => {
    if (!parsed.repeatDays?.length) return [finalDate];
    const out: ISODate[] = [];
    for (let i = 0; i < REPEAT_WEEKS * 7; i++) {
      const d = addDays(finalDate, i);
      if (parsed.repeatDays.includes(weekday(d))) out.push(d);
    }
    return out;
  }, [parsed.repeatDays, finalDate]);

  function save() {
    if (!ready) return;
    if (asWorkout) {
      const plan = data.plans.find((p) => parsed.title.toLowerCase().includes(p.name.toLowerCase()));
      const list: Omit<WorkoutSession, 'id' | 'createdAt'>[] = workoutDates.map((d) => ({
        name: parsed.title,
        planId: plan?.id,
        date: d,
        time: finalStart,
        status: 'scheduled',
      }));
      const ids = addSessions(list);
      toast(
        ids.length > 1 ? `Added ${ids.length} ${parsed.title} sessions` : `Scheduled ${parsed.title} for ${relativeDay(finalDate, today)}`,
        'Undo',
        () => deleteSessions(ids),
      );
    } else {
      const id = upsertEvent({
        title: parsed.title,
        date: finalDate,
        start: finalStart,
        end: finalStart ? parsed.end : undefined,
        repeatDays: parsed.repeatDays,
      });
      toast(`Added ${parsed.title}`, 'Undo', () => deleteEvent(id));
    }
    onClose();
  }

  return (
    <Sheet title="Add to calendar" onClose={onClose}>
      <div className="field">
        <label htmlFor="qa-text">Type it the way you'd say it</label>
        <input
          id="qa-text"
          className="input"
          placeholder="pilates every mon wed 8am"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setAsWorkoutOverride(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') save();
          }}
          autoFocus
          autoComplete="off"
        />
      </div>
      {!text ? (
        <div className="wrap">
          {EXAMPLES.map((ex) => (
            <button key={ex} type="button" className="chip chip-sm" onClick={() => setText(ex)}>
              {ex}
            </button>
          ))}
        </div>
      ) : null}
      {ready ? (
        <div className="inset stack-sm" aria-live="polite">
          <div className="row" style={{ gap: 8 }}>
            {asWorkout ? <Dumbbell size={16} color="var(--berry)" /> : <CalendarDays size={16} color="var(--berry)" />}
            <strong className="grow ellipsis">{parsed.title}</strong>
          </div>
          <span className="small muted">
            {parsed.repeatDays?.length ? `${describeDays(parsed.repeatDays)}, starting ${relativeDay(finalDate, today)}` : formatLongDate(finalDate)}
            {finalStart ? ` · ${formatTimeHHMM(finalStart)}` : ''}
            {finalStart && parsed.end ? `–${formatTimeHHMM(parsed.end)}` : ''}
          </span>
          {asWorkout && parsed.repeatDays?.length ? (
            <span className="tiny muted">
              Adds {workoutDates.length} workouts over the next {REPEAT_WEEKS} weeks, so each one can be marked done.
            </span>
          ) : null}
        </div>
      ) : null}
      {data.settings.enabled.workouts ? (
        <div className="setting-row" style={{ borderBottom: 0, padding: '2px 0' }}>
          <div>
            <div style={{ fontWeight: 600 }}>Count it as a workout</div>
            <div className="tiny muted">Workouts count toward your weekly goal</div>
          </div>
          <Switch on={!!asWorkout} onChange={(v) => setAsWorkoutOverride(v)} label="Count it as a workout" />
        </div>
      ) : null}
      <div className="sheet-actions">
        <button className="btn btn-primary" disabled={!ready} onClick={save}>
          Add
        </button>
      </div>
      {data.settings.enabled.workouts ? (
        <button
          type="button"
          className="link-btn"
          style={{ alignSelf: 'center' }}
          onClick={() => {
            onClose();
            useStore.getState().openSheet({ kind: 'schedule', initialDate: finalDate });
          }}
        >
          Schedule a workout with a plan or reminder instead
        </button>
      ) : null}
    </Sheet>
  );
}

export function EventSheet({ eventId, googleId, date, onClose }: { eventId?: string; googleId?: string; date?: ISODate; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const upsertEvent = useStore((s) => s.upsertEvent);
  const deleteEvent = useStore((s) => s.deleteEvent);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const g = googleId ? data.google.events.find((e) => e.id === googleId) : undefined;
  const ev = eventId ? data.events.find((e) => e.id === eventId) : undefined;

  const [title, setTitle] = useState(ev?.title || '');
  const [evDate, setEvDate] = useState(ev?.date || date || today);
  const [start, setStart] = useState(ev?.start || '');
  const [end, setEnd] = useState(ev?.end || '');
  const [repeat, setRepeat] = useState<number[]>(ev?.repeatDays || []);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (g) {
    return (
      <Sheet title={g.title} onClose={onClose}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <span className="pill pill-berry">
            {relativeDay(g.date, today)}
            {g.allDay ? ' · all day' : g.start ? ` · ${formatTimeHHMM(g.start)}${g.end ? '–' + formatTimeHHMM(g.end) : ''}` : ''}
          </span>
          <span className="pill">
            <span className="cal-dot" style={{ background: g.color || 'var(--rose)' }} /> {g.calendarName}
          </span>
        </div>
        <p className="small muted">From Google Calendar. Edit it there and tap Sync in Settings to update it here.</p>
        {g.link ? (
          <a className="btn btn-outline" href={g.link} target="_blank" rel="noopener noreferrer">
            <ExternalLink size={16} /> Open in Google Calendar
          </a>
        ) : null}
      </Sheet>
    );
  }

  const ok = title.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(evDate);
  return (
    <Sheet title={ev ? 'Edit event' : 'New event'} onClose={onClose}>
      <div className="field">
        <label htmlFor="ev-title">Title</label>
        <input id="ev-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!ev} />
      </div>
      <div className="field">
        <label htmlFor="ev-date">{repeat.length ? 'Starts on' : 'Day'}</label>
        <input id="ev-date" type="date" className="input" value={evDate} onChange={(e) => setEvDate(e.target.value)} />
      </div>
      <div className="input-row">
        <div className="field">
          <label htmlFor="ev-start">Start (optional)</label>
          <input id="ev-start" type="time" className="input" value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="ev-end">End (optional)</label>
          <input id="ev-end" type="time" className="input" value={end} disabled={!start} onChange={(e) => setEnd(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <span className="label row" style={{ gap: 6 }}>
          <Repeat size={14} /> Repeats on
        </span>
        <div className="strip" role="group" aria-label="Repeat days">
          {WEEKDAY_LETTER.map((l, i) => (
            <button
              key={i}
              type="button"
              className="chip"
              style={{ justifyContent: 'center', padding: 0 }}
              aria-pressed={repeat.includes(i)}
              aria-label={WEEKDAY_SHORT[i]}
              onClick={() => setRepeat(repeat.includes(i) ? repeat.filter((d) => d !== i) : [...repeat, i].sort())}
            >
              {l}
            </button>
          ))}
        </div>
        <span className="tiny muted">{repeat.length ? describeDays(repeat) : 'Does not repeat'}</span>
      </div>
      <div className="sheet-actions">
        <button
          className="btn btn-primary"
          disabled={!ok}
          onClick={() => {
            upsertEvent({
              id: ev?.id,
              title: title.trim(),
              date: evDate,
              start: start || undefined,
              end: start && end ? end : undefined,
              repeatDays: repeat.length ? repeat : undefined,
              repeatUntil: ev?.repeatUntil,
            });
            toast(ev ? 'Event updated' : 'Event added');
            onClose();
          }}
        >
          Save
        </button>
      </div>
      {ev ? (
        confirmDelete ? (
          <Confirm
            text={ev.repeatDays?.length ? 'Delete this event and all its repeats?' : 'Delete this event?'}
            confirmLabel="Delete"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              const copy = { ...ev };
              deleteEvent(ev.id);
              toast('Event deleted', 'Undo', () => upsertEvent(copy));
              onClose();
            }}
          />
        ) : (
          <div className="row">
            {ev.repeatDays?.length && date && date > ev.date ? (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  upsertEvent({ ...ev, repeatUntil: addDays(date, -1) });
                  toast('Stopped repeating from this day');
                  onClose();
                }}
              >
                Stop repeats from {relativeDay(date, today)}
              </button>
            ) : null}
            <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Delete
            </button>
          </div>
        )
      ) : null}
    </Sheet>
  );
}
