import { useState } from 'react';
import { Trash2, ExternalLink, Plus, CalendarPlus, Check, SkipForward, CalendarClock, Undo2 } from 'lucide-react';
import { Sheet, Confirm, Stepper } from './ui';
import { useStore } from '../lib/store';
import type { ISODate } from '../lib/types';
import { combine, formatLongDate, formatTimeHHMM, relativeDay, toHHMM, formatMonthDay, addDays } from '../lib/dates';
import { workoutGoalForWeek } from '../lib/selectors';
import { useToday } from '../lib/hooks';
import { permissionState, requestPermission } from '../lib/notify';

const REMINDERS: { v: number | undefined; t: string }[] = [
  { v: undefined, t: 'No reminder' },
  { v: 0, t: 'At start time' },
  { v: 15, t: '15 minutes before' },
  { v: 60, t: '1 hour before' },
];

async function maybeAskPermission() {
  if (permissionState() === 'default') await requestPermission();
}

export function ScheduleSheet({
  sessionId,
  initialDate,
  planId: initialPlanId,
  onClose,
}: {
  sessionId?: string;
  initialDate?: ISODate;
  planId?: string;
  onClose: () => void;
}) {
  const data = useStore((s) => s.data);
  const upsertSession = useStore((s) => s.upsertSession);
  const deleteSession = useStore((s) => s.deleteSession);
  const openSheet = useStore((s) => s.openSheet);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const existing = sessionId ? data.sessions.find((s) => s.id === sessionId) : undefined;
  const initialPlan = data.plans.find((p) => p.id === (existing?.planId || initialPlanId));

  const [planId, setPlanId] = useState<string>(initialPlan?.id || '');
  const [name, setName] = useState(existing?.name || initialPlan?.name || '');
  const [date, setDate] = useState<ISODate>(existing?.date || initialDate || today);
  const [time, setTime] = useState(existing?.time || '');
  const [reminder, setReminder] = useState<number | undefined>(existing?.reminderMinBefore);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canSave = name.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date);

  function save() {
    if (!canSave) return;
    upsertSession({
      id: existing?.id,
      name: name.trim(),
      planId: planId || undefined,
      date,
      time: time || undefined,
      reminderMinBefore: time ? reminder : undefined,
      status: existing?.status || 'scheduled',
      completedAt: existing?.completedAt,
      durationMin: existing?.durationMin,
      notes: existing?.notes,
    });
    toast(existing ? `Moved to ${relativeDay(date, today)}` : `Scheduled for ${relativeDay(date, today)}`);
    onClose();
  }

  return (
    <Sheet title={existing ? 'Reschedule workout' : 'Schedule a workout'} onClose={onClose}>
      {data.plans.length > 0 ? (
        <div className="field">
          <label htmlFor="sched-plan">Use a saved plan</label>
          <select
            id="sched-plan"
            className="select"
            value={planId}
            onChange={(e) => {
              const id = e.target.value;
              setPlanId(id);
              const p = data.plans.find((x) => x.id === id);
              if (p && (!name.trim() || data.plans.some((x) => x.name === name))) setName(p.name);
            }}
          >
            <option value="">No plan, just a name</option>
            {data.plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <p className="small muted">
          Tip: save a plan under My plans to reuse a routine.{' '}
          <button className="link-btn" onClick={() => openSheet({ kind: 'plan' })}>
            Create one
          </button>
        </p>
      )}
      <div className="field">
        <label htmlFor="sched-name">Workout name</label>
        <input
          id="sched-name"
          className="input"
          placeholder="Pilates, run, upper body…"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <div className="input-row">
        <div className="field">
          <label htmlFor="sched-date">Day</label>
          <input id="sched-date" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="sched-time">Time (optional)</label>
          <input id="sched-time" type="time" className="input" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      <div className="wrap">
        {[1, 2, 7].map((n) => (
          <button key={n} type="button" className="chip chip-sm" onClick={() => setDate(addDays(today, n))}>
            {n === 1 ? 'Tomorrow' : n === 2 ? 'In 2 days' : 'Next week'}
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="sched-rem">Reminder</label>
        <select
          id="sched-rem"
          className="select"
          disabled={!time}
          value={reminder === undefined ? '' : String(reminder)}
          onChange={(e) => {
            const v = e.target.value === '' ? undefined : Number(e.target.value);
            setReminder(v);
            if (v !== undefined) void maybeAskPermission();
          }}
        >
          {REMINDERS.map((r) => (
            <option key={String(r.v)} value={r.v === undefined ? '' : r.v}>
              {r.t}
            </option>
          ))}
        </select>
        {!time ? <span className="tiny muted">Set a time to add a reminder.</span> : <span className="tiny muted">Reminders fire while the app is open.</span>}
      </div>
      <div className="sheet-actions">
        <button className="btn btn-primary" disabled={!canSave} onClick={save}>
          {existing ? 'Save' : 'Schedule'}
        </button>
      </div>
      {existing ? (
        confirmDelete ? (
          <Confirm
            text="Remove this workout from your plan?"
            confirmLabel="Remove"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              deleteSession(existing.id);
              toast('Workout removed');
              onClose();
            }}
          />
        ) : (
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} /> Remove workout
          </button>
        )
      ) : null}
    </Sheet>
  );
}

export function LogWorkoutSheet({ sessionId, initialDate, onClose }: { sessionId?: string; initialDate?: ISODate; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const upsertSession = useStore((s) => s.upsertSession);
  const completeSession = useStore((s) => s.completeSession);
  const uncompleteSession = useStore((s) => s.uncompleteSession);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const existing = sessionId ? data.sessions.find((s) => s.id === sessionId) : undefined;

  const [name, setName] = useState(existing?.name || '');
  const [date, setDate] = useState<ISODate>(existing?.date || initialDate || today);
  const [duration, setDuration] = useState(existing?.durationMin ? String(existing.durationMin) : '');
  const [notes, setNotes] = useState(existing?.notes || '');
  const canSave = name.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date);

  function save() {
    if (!canSave) return;
    const durationMin = duration ? Math.max(0, parseInt(duration, 10)) || undefined : undefined;
    if (existing) {
      upsertSession({ ...existing, name: name.trim(), date, notes: notes.trim() || undefined, durationMin });
      if (existing.status !== 'done') {
        completeSession(existing.id);
        toast(`${name.trim()} marked done`, 'Undo', () => uncompleteSession(existing.id));
      } else {
        toast('Workout updated');
      }
    } else {
      const now = Date.now();
      const completedAt = date === today ? now : combine(date, toHHMM(now));
      const id = upsertSession({
        name: name.trim(),
        date,
        status: 'done',
        completedAt,
        durationMin,
        notes: notes.trim() || undefined,
      });
      toast(`Logged ${name.trim()}`, 'Undo', () => useStore.getState().deleteSession(id));
    }
    onClose();
  }

  return (
    <Sheet title={existing ? (existing.status === 'done' ? 'Edit workout' : 'Complete workout') : 'Log a workout'} onClose={onClose}>
      <div className="field">
        <label htmlFor="log-name">What did you do?</label>
        <input id="log-name" className="input" placeholder="Walk, yoga, gym…" value={name} onChange={(e) => setName(e.target.value)} autoFocus={!existing} />
      </div>
      <div className="input-row">
        <div className="field">
          <label htmlFor="log-date">Day</label>
          <input id="log-date" type="date" className="input" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="log-dur">Minutes (optional)</label>
          <input id="log-dur" type="number" inputMode="numeric" min={0} className="input" placeholder="30" value={duration} onChange={(e) => setDuration(e.target.value)} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="log-notes">Notes (optional)</label>
        <textarea id="log-notes" className="textarea" style={{ minHeight: 80 }} placeholder="How did it go?" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
      <div className="sheet-actions">
        <button className="btn btn-primary" disabled={!canSave} onClick={save}>
          {existing && existing.status !== 'done' ? 'Mark done' : 'Save'}
        </button>
      </div>
    </Sheet>
  );
}

export function SessionSheet({ sessionId, onClose }: { sessionId: string; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const completeSession = useStore((s) => s.completeSession);
  const uncompleteSession = useStore((s) => s.uncompleteSession);
  const skipSession = useStore((s) => s.skipSession);
  const upsertSession = useStore((s) => s.upsertSession);
  const deleteSession = useStore((s) => s.deleteSession);
  const openSheet = useStore((s) => s.openSheet);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const s = data.sessions.find((x) => x.id === sessionId);
  if (!s) {
    return (
      <Sheet title="Workout" onClose={onClose}>
        <p className="muted">This workout no longer exists.</p>
      </Sheet>
    );
  }
  const plan = s.planId ? data.plans.find((p) => p.id === s.planId) : undefined;

  return (
    <Sheet title={s.name} onClose={onClose}>
      <div className="row" style={{ flexWrap: 'wrap' }}>
        <span className="pill pill-berry">
          {relativeDay(s.date, today)}
          {s.time ? ` · ${formatTimeHHMM(s.time)}` : ''}
        </span>
        {s.status === 'done' ? (
          <span className="pill pill-ok">
            <Check size={12} /> Completed
          </span>
        ) : s.status === 'skipped' ? (
          <span className="pill">Skipped</span>
        ) : (
          <span className="pill">Scheduled</span>
        )}
        {s.durationMin ? <span className="pill tabular">{s.durationMin} min</span> : null}
      </div>
      <p className="small muted">{formatLongDate(s.date)}</p>
      {plan ? (
        <div className="card">
          <div className="card-head">
            <h3>{plan.name}</h3>
            <button className="link-btn" onClick={() => openSheet({ kind: 'plan', planId: plan.id })}>
              Edit plan
            </button>
          </div>
          {plan.body ? <p className="pre">{plan.body}</p> : <p className="muted small">No details written yet.</p>}
          {plan.link ? (
            <a className="btn btn-outline btn-sm" href={plan.link} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={16} /> Open link
            </a>
          ) : null}
        </div>
      ) : null}
      {s.notes ? <p className="pre inset">{s.notes}</p> : null}

      {s.status === 'scheduled' ? (
        <div className="stack">
          <button
            className="btn btn-primary btn-block"
            onClick={() => {
              completeSession(s.id);
              toast(`${s.name} marked done`, 'Undo', () => uncompleteSession(s.id));
              onClose();
            }}
          >
            <Check size={18} /> Mark done
          </button>
          <button className="btn btn-secondary btn-block" onClick={() => openSheet({ kind: 'log-workout', sessionId: s.id })}>
            Mark done with details
          </button>
          <div className="row">
            <button className="btn btn-outline grow" onClick={() => openSheet({ kind: 'schedule', sessionId: s.id })}>
              <CalendarClock size={16} /> Reschedule
            </button>
            <button
              className="btn btn-outline grow"
              onClick={() => {
                skipSession(s.id);
                toast('Skipped. No worries, next time.', 'Undo', () => uncompleteSession(s.id));
                onClose();
              }}
            >
              <SkipForward size={16} /> Skip
            </button>
          </div>
        </div>
      ) : s.status === 'done' ? (
        <div className="stack">
          <button className="btn btn-secondary btn-block" onClick={() => openSheet({ kind: 'log-workout', sessionId: s.id })}>
            Edit details
          </button>
          <button
            className="btn btn-outline btn-block"
            onClick={() => {
              uncompleteSession(s.id);
              toast('Marked as not done');
              onClose();
            }}
          >
            <Undo2 size={16} /> Mark as not done
          </button>
        </div>
      ) : (
        <div className="stack">
          <button
            className="btn btn-secondary btn-block"
            onClick={() => {
              upsertSession({ ...s, status: 'scheduled' });
              toast('Back on the plan');
            }}
          >
            Put back on the plan
          </button>
        </div>
      )}
      {confirmDelete ? (
        <Confirm
          text="Delete this workout? It will no longer count toward your week."
          confirmLabel="Delete"
          onCancel={() => setConfirmDelete(false)}
          onConfirm={() => {
            deleteSession(s.id);
            toast('Workout deleted');
            onClose();
          }}
        />
      ) : (
        <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} /> Delete
        </button>
      )}
    </Sheet>
  );
}

export function PlansSheet({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  return (
    <Sheet
      title="My plans"
      onClose={onClose}
      right={
        <button className="btn btn-primary btn-sm" onClick={() => openSheet({ kind: 'plan' })}>
          <Plus size={16} /> New
        </button>
      }
    >
      {data.plans.length === 0 ? (
        <div className="empty">
          <p>Write a routine once, in your own words, and reuse it whenever you schedule a workout.</p>
          <button className="btn btn-primary btn-sm" onClick={() => openSheet({ kind: 'plan' })}>
            Create a plan
          </button>
        </div>
      ) : (
        data.plans.map((p) => (
          <div className="card" key={p.id}>
            <div className="card-head">
              <h3>{p.name}</h3>
              <button className="link-btn" onClick={() => openSheet({ kind: 'plan', planId: p.id })}>
                Edit
              </button>
            </div>
            {p.body ? (
              <p className="pre small muted" style={{ maxHeight: 96, overflow: 'hidden' }}>
                {p.body}
              </p>
            ) : null}
            <div className="row">
              <button className="btn btn-secondary btn-sm" onClick={() => openSheet({ kind: 'schedule', planId: p.id })}>
                <CalendarPlus size={16} /> Schedule
              </button>
              {p.link ? (
                <a className="btn btn-ghost btn-sm" href={p.link} target="_blank" rel="noopener noreferrer">
                  <ExternalLink size={16} /> Link
                </a>
              ) : null}
            </div>
          </div>
        ))
      )}
    </Sheet>
  );
}

export function PlanSheet({ planId, onClose }: { planId?: string; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const upsertPlan = useStore((s) => s.upsertPlan);
  const deletePlan = useStore((s) => s.deletePlan);
  const toast = useStore((s) => s.toast);
  const existing = planId ? data.plans.find((p) => p.id === planId) : undefined;
  const [name, setName] = useState(existing?.name || '');
  const [body, setBody] = useState(existing?.body || '');
  const [link, setLink] = useState(existing?.link || '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const canSave = name.trim().length > 0;
  const linkOk = !link.trim() || /^https?:\/\//i.test(link.trim());

  return (
    <Sheet title={existing ? 'Edit plan' : 'New workout plan'} onClose={onClose}>
      <div className="field">
        <label htmlFor="plan-name">Plan name</label>
        <input id="plan-name" className="input" placeholder="Morning Pilates" value={name} onChange={(e) => setName(e.target.value)} autoFocus={!existing} />
      </div>
      <div className="field">
        <label htmlFor="plan-body">The plan, in your own words</label>
        <textarea
          id="plan-body"
          className="textarea"
          placeholder={'Warm up 5 min\n3 × 12 squats\n3 × 10 push-ups\nStretch'}
          value={body}
          onChange={(e) => setBody(e.target.value)}
        />
        <span className="tiny muted">Line breaks are kept, so a pasted routine stays readable.</span>
      </div>
      <div className="field">
        <label htmlFor="plan-link">Video or app link (optional)</label>
        <input id="plan-link" className="input" type="url" inputMode="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
        {!linkOk ? <span className="tiny" style={{ color: 'var(--warn)' }}>Links need to start with http:// or https://</span> : null}
      </div>
      <div className="sheet-actions">
        <button
          className="btn btn-primary"
          disabled={!canSave || !linkOk}
          onClick={() => {
            upsertPlan({ id: existing?.id, name: name.trim(), body, link: link.trim() || undefined });
            toast(existing ? 'Plan updated' : 'Plan saved');
            onClose();
          }}
        >
          Save plan
        </button>
      </div>
      {existing ? (
        confirmDelete ? (
          <Confirm
            text="Delete this plan? Scheduled workouts keep their names."
            confirmLabel="Delete"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              deletePlan(existing.id);
              toast('Plan deleted');
              onClose();
            }}
          />
        ) : (
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} /> Delete plan
          </button>
        )
      ) : null}
    </Sheet>
  );
}

export function WeekGoalSheet({ weekStart, onClose }: { weekStart: ISODate; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const setWeekGoal = useStore((s) => s.setWeekGoal);
  const toast = useStore((s) => s.toast);
  const [goal, setGoal] = useState(workoutGoalForWeek(data, weekStart));
  return (
    <Sheet title="Weekly workout goal" onClose={onClose}>
      <p className="muted">
        Week of {formatMonthDay(weekStart)}. This goal also carries forward to later weeks until you change it again. Earlier weeks keep their own goals.
      </p>
      <div className="row-between">
        <span>Workouts this week</span>
        <Stepper value={goal} onChange={setGoal} min={0} max={14} label="weekly goal" />
      </div>
      <div className="sheet-actions">
        <button
          className="btn btn-primary"
          onClick={() => {
            setWeekGoal(weekStart, goal);
            toast(`Goal set: ${goal} workout${goal === 1 ? '' : 's'}`);
            onClose();
          }}
        >
          Save goal
        </button>
      </div>
    </Sheet>
  );
}
