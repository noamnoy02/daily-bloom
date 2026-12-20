import { Checkbox, Dots } from './ui';
import { useStore } from '../lib/store';
import type { Habit, ISODate } from '../lib/types';
import { habitLogOn, habitWeekProgress, weekKey } from '../lib/selectors';
import { frequencyText } from './HabitSheets';

export function HabitRow({ habit, date, showFrequency, onOpen }: { habit: Habit; date: ISODate; showFrequency?: boolean; onOpen?: () => void }) {
  const data = useStore((s) => s.data);
  const logHabit = useStore((s) => s.logHabit);
  const unlogHabit = useStore((s) => s.unlogHabit);
  const openSheet = useStore((s) => s.openSheet);
  const toast = useStore((s) => s.toast);
  const log = habitLogOn(data, habit.id, date);
  const done = !!log;
  const ws = weekKey(data, date);
  const p = habitWeekProgress(data, habit, ws);
  const weekly = habit.frequency.type === 'weekly';

  function toggle() {
    if (done) {
      const amount = log?.amount;
      unlogHabit(habit.id, date);
      toast('Check-off removed', 'Undo', () => logHabit(habit.id, date, amount));
      return;
    }
    if (habit.quantity) {
      openSheet({ kind: 'habit-amount', habitId: habit.id, date });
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
      : done && log?.amount !== undefined
        ? `${log.amount} ${habit.quantity?.unit || ''}`.trim()
        : habit.quantity
          ? `${habit.quantity.target} ${habit.quantity.unit}`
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
        </span>
        {subtitle ? <span className="small muted">{subtitle}</span> : null}
        {weekly && done && log?.amount !== undefined ? (
          <span className="small muted">
            Today: {log.amount} {habit.quantity?.unit}
          </span>
        ) : null}
      </button>
      {weekly ? <Dots done={p.done} total={p.target} /> : null}
    </div>
  );
}
