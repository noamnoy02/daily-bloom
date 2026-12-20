import { useEffect, useRef } from 'react';
import { Minus, Plus, Flame } from 'lucide-react';
import { Checkbox, Dots, Bar } from './ui';
import { useStore } from '../lib/store';
import type { Habit, ISODate } from '../lib/types';
import { habitDoneOn, habitLogOn, habitWeekProgress, weekKey } from '../lib/selectors';
import { cleanDays, habitStreak, nextMilestone } from '../lib/streaks';
import { frequencyText } from './HabitSheets';

/** Press once to step; hold to keep stepping, faster over time. */
function useHold(step: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  const start = () => {
    stop();
    step();
    let delay = 380;
    const tick = () => {
      step();
      delay = Math.max(60, delay * 0.82);
      timer.current = setTimeout(tick, delay);
    };
    timer.current = setTimeout(tick, delay);
  };
  return {
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      start();
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        step();
      }
    },
  };
}

function StreakBadge({ habit, date }: { habit: Habit; date: ISODate }) {
  const data = useStore((s) => s.data);
  const s = habitStreak(data, habit, date);
  if (s.count < 2) return null;
  return (
    <span className="pill pill-berry tabular" title={`${s.count}-${s.unit} streak`}>
      <Flame size={12} /> {s.count}
      {s.unit === 'week' ? 'w' : 'd'}
    </span>
  );
}

function AvoidRow({ habit, date, onOpen }: { habit: Habit; date: ISODate; onOpen?: () => void }) {
  const slipHabit = useStore((s) => s.slipHabit);
  const unslipHabit = useStore((s) => s.unslipHabit);
  const toast = useStore((s) => s.toast);
  const days = cleanDays(habit, date);
  const slippedToday = (habit.slips || []).includes(date);
  const next = nextMilestone(days);
  const unit = habit.name.toLowerCase();
  return (
    <div className="check-row">
      <span className="avoid-count tabular" aria-hidden="true">
        {days}
      </span>
      <button className="grow stack-sm" style={{ textAlign: 'left', gap: 2, minWidth: 0 }} onClick={onOpen} disabled={!onOpen}>
        <span className="row" style={{ gap: 6 }}>
          {habit.icon ? <span aria-hidden="true">{habit.icon}</span> : null}
          <span className="ellipsis" style={{ fontWeight: 600 }}>
            {habit.name}
          </span>
        </span>
        <span className="small muted">
          {slippedToday
            ? 'Fresh start tomorrow. One day does not undo the rest.'
            : `${days} day${days === 1 ? '' : 's'} ${unit}${next ? ` · next medal at ${next} days` : ''}`}
        </span>
      </button>
      {slippedToday ? (
        <button
          className="btn btn-ghost btn-sm"
          onClick={() => {
            unslipHabit(habit.id, date);
            toast('Slip removed');
          }}
        >
          Undo
        </button>
      ) : (
        <button
          className="btn btn-outline btn-sm"
          onClick={() => {
            slipHabit(habit.id, date);
            toast('Logged. The count starts again tomorrow.', 'Undo', () => unslipHabit(habit.id, date));
          }}
        >
          I slipped
        </button>
      )}
    </div>
  );
}

function CounterRow({ habit, date, onOpen, showFrequency }: { habit: Habit; date: ISODate; onOpen?: () => void; showFrequency?: boolean }) {
  const data = useStore((s) => s.data);
  const toast = useStore((s) => s.toast);
  const log = habitLogOn(data, habit.id, date);
  const amount = log?.amount ?? 0;
  const target = habit.quantity!.target;
  const unit = habit.quantity!.unit;
  const stepSize = target >= 60 ? 5 : 1;
  const ws = weekKey(data, date);
  const p = habitWeekProgress(data, habit, ws);
  const weekly = habit.frequency.type === 'weekly';

  const change = (delta: number) => {
    const st = useStore.getState();
    const current = habitLogOn(st.data, habit.id, date)?.amount ?? 0;
    const nextVal = Math.max(0, Math.round((current + delta) * 10) / 10);
    st.setHabitAmount(habit.id, date, nextVal);
    if (current < target && nextVal >= target) toast(`${habit.name}: target reached`);
  };
  const minus = useHold(() => change(-stepSize));
  const plus = useHold(() => change(stepSize));
  const reached = amount >= target;

  return (
    <div className="check-row counter-row">
      <div className="grow stack-sm" style={{ gap: 4, minWidth: 0 }}>
        <button className="row" style={{ gap: 6, textAlign: 'left' }} onClick={onOpen} disabled={!onOpen}>
          {habit.icon ? <span aria-hidden="true">{habit.icon}</span> : null}
          <span className="ellipsis" style={{ fontWeight: 600 }}>
            {habit.name}
          </span>
          <StreakBadge habit={habit} date={date} />
        </button>
        <span className="small muted tabular">
          {amount} of {target} {unit} today
          {weekly ? ` · ${p.done} of ${p.target} this week` : showFrequency ? ` · ${frequencyText(habit.frequency)}` : ''}
        </span>
        <Bar value={amount} max={target} />
      </div>
      <div className={`counter ${reached ? 'reached' : ''}`}>
        <button type="button" aria-label={`Less ${habit.name}`} disabled={amount <= 0} {...minus}>
          <Minus size={16} />
        </button>
        <span className="tabular" aria-live="polite">
          {amount}
        </span>
        <button type="button" aria-label={`More ${habit.name}`} {...plus}>
          <Plus size={16} />
        </button>
      </div>
    </div>
  );
}

export function HabitRow({ habit, date, showFrequency, onOpen }: { habit: Habit; date: ISODate; showFrequency?: boolean; onOpen?: () => void }) {
  const data = useStore((s) => s.data);
  const logHabit = useStore((s) => s.logHabit);
  const unlogHabit = useStore((s) => s.unlogHabit);
  const toast = useStore((s) => s.toast);

  if (habit.kind === 'avoid') return <AvoidRow habit={habit} date={date} onOpen={onOpen} />;
  if (habit.quantity) return <CounterRow habit={habit} date={date} onOpen={onOpen} showFrequency={showFrequency} />;

  const done = habitDoneOn(data, habit.id, date);
  const ws = weekKey(data, date);
  const p = habitWeekProgress(data, habit, ws);
  const weekly = habit.frequency.type === 'weekly';

  function toggle() {
    if (done) {
      unlogHabit(habit.id, date);
      toast('Check-off removed', 'Undo', () => logHabit(habit.id, date));
      return;
    }
    logHabit(habit.id, date);
    toast(`${habit.name} done`, 'Undo', () => unlogHabit(habit.id, date));
  }

  const subtitle = weekly
    ? p.done >= p.target
      ? `Done for the week · ${p.done} of ${p.target}`
      : `${p.done} of ${p.target} this week`
    : showFrequency
      ? frequencyText(habit.frequency)
      : '';

  return (
    <div className="check-row">
      <Checkbox checked={done} onChange={toggle} label={`${habit.name}${done ? ', done' : ''}`} />
      <button className="grow stack-sm" style={{ textAlign: 'left', gap: 2, minWidth: 0 }} onClick={onOpen} disabled={!onOpen}>
        <span className={`row ${done && !weekly ? 'done-text' : ''}`} style={{ gap: 6 }}>
          {habit.icon ? <span aria-hidden="true">{habit.icon}</span> : null}
          <span className="ellipsis" style={{ fontWeight: 600 }}>
            {habit.name}
          </span>
          {habit.status === 'paused' ? <span className="pill">Paused</span> : null}
          <StreakBadge habit={habit} date={date} />
        </span>
        {subtitle ? <span className="small muted">{subtitle}</span> : null}
      </button>
      {weekly ? <Dots done={p.done} total={p.target} /> : null}
    </div>
  );
}
