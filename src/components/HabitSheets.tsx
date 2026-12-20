import { useState } from 'react';
import { Trash2, Pause, Play, Archive, ArchiveRestore } from 'lucide-react';
import { Sheet, Confirm, Stepper, Switch } from './ui';
import { useStore } from '../lib/store';
import type { Habit, HabitFrequency, HabitKind, ISODate } from '../lib/types';
import { WEEKDAY_LETTER, WEEKDAY_SHORT, todayISO } from '../lib/dates';
import { habitLogOn } from '../lib/selectors';
import { permissionState, requestPermission } from '../lib/notify';

export const ICONS = ['📖', '🧴', '🧹', '🎨', '🧘', '🚶', '🎹', '✍️', '🌙', '🪴', '🎧', '💊', '💧', '🥗', '🍬', '📵', '🚭', '☕'];

export interface HabitSuggestion {
  name: string;
  icon: string;
  frequency: HabitFrequency;
  quantity?: { target: number; unit: string };
  kind?: HabitKind;
}

export const SUGGESTIONS: HabitSuggestion[] = [
  { name: 'Reading', icon: '📖', frequency: { type: 'weekly', timesPerWeek: 3 }, quantity: { target: 15, unit: 'min' } },
  { name: 'Evening skincare', icon: '🧴', frequency: { type: 'days', days: [0, 2, 4] } },
  { name: 'Tidy my room', icon: '🧹', frequency: { type: 'weekly', timesPerWeek: 2 } },
  { name: 'Practice a hobby', icon: '🎨', frequency: { type: 'weekly', timesPerWeek: 2 } },
  { name: 'Supplements', icon: '💊', frequency: { type: 'days', days: [0, 1, 2, 3, 4, 5, 6] } },
  { name: 'Sugar-free', icon: '🍬', frequency: { type: 'days', days: [0, 1, 2, 3, 4, 5, 6] }, kind: 'avoid' },
  { name: 'No scrolling at night', icon: '📵', frequency: { type: 'days', days: [0, 1, 2, 3, 4, 5, 6] }, kind: 'avoid' },
];

export function frequencyText(f: HabitFrequency): string {
  if (f.type === 'weekly') return `${f.timesPerWeek}× a week, any days`;
  if (f.days.length === 7) return 'Every day';
  if (f.days.length === 0) return 'No days chosen';
  const sorted = [...f.days].sort();
  return sorted.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

export function HabitSheet({ habitId, suggestion, onClose }: { habitId?: string; suggestion?: HabitSuggestion; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const upsertHabit = useStore((s) => s.upsertHabit);
  const setHabitStatus = useStore((s) => s.setHabitStatus);
  const deleteHabit = useStore((s) => s.deleteHabit);
  const toast = useStore((s) => s.toast);
  const existing = habitId ? data.habits.find((h) => h.id === habitId) : undefined;
  const seed = existing || suggestion;

  const [name, setName] = useState(seed?.name || '');
  const [kind, setKind] = useState<HabitKind>(seed?.kind || 'do');
  const [startDate, setStartDate] = useState(existing?.startDate || todayISO());
  const [icon, setIcon] = useState<string>(seed?.icon || '');
  const [freqType, setFreqType] = useState<'days' | 'weekly'>(seed?.frequency.type || 'days');
  const [days, setDays] = useState<number[]>(seed?.frequency.type === 'days' ? seed.frequency.days : [1, 3, 5]);
  const [times, setTimes] = useState<number>(seed?.frequency.type === 'weekly' ? seed.frequency.timesPerWeek : 3);
  const [hasQty, setHasQty] = useState(!!seed?.quantity);
  const [qtyTarget, setQtyTarget] = useState(seed?.quantity ? String(seed.quantity.target) : '15');
  const [qtyUnit, setQtyUnit] = useState(seed?.quantity?.unit || 'min');
  const [hasReminder, setHasReminder] = useState(!!existing?.reminderTime);
  const [reminderTime, setReminderTime] = useState(existing?.reminderTime || '20:00');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const canSave = name.trim().length > 0 && (kind === 'avoid' || (freqType === 'weekly' ? times > 0 : days.length > 0));

  function save() {
    if (!canSave) return;
    const frequency: HabitFrequency = freqType === 'weekly' ? { type: 'weekly', timesPerWeek: times } : { type: 'days', days: [...days].sort() };
    const target = parseFloat(qtyTarget);
    if (kind === 'avoid') {
      upsertHabit({
        id: existing?.id,
        name: name.trim(),
        icon: icon || undefined,
        frequency: { type: 'days', days: [0, 1, 2, 3, 4, 5, 6] },
        kind: 'avoid',
        startDate,
        slips: existing?.slips,
        status: existing?.status,
      });
      toast(existing ? 'Habit updated' : `Counting days: ${name.trim()}`);
      onClose();
      return;
    }
    upsertHabit({
      id: existing?.id,
      name: name.trim(),
      icon: icon || undefined,
      frequency,
      quantity: hasQty && Number.isFinite(target) && target > 0 ? { target, unit: qtyUnit.trim() || 'times' } : undefined,
      reminderTime: hasReminder ? reminderTime : undefined,
      status: existing?.status,
      kind: 'do',
    });
    toast(existing ? 'Habit updated' : `Added ${name.trim()}`);
    onClose();
  }

  return (
    <Sheet title={existing ? 'Edit habit' : 'New habit'} onClose={onClose}>
      <div className="field">
        <label htmlFor="habit-name">Name</label>
        <input id="habit-name" className="input" placeholder={kind === 'avoid' ? 'Sugar-free' : 'Read before bed'} value={name} onChange={(e) => setName(e.target.value)} autoFocus={!existing && !suggestion} />
      </div>
      <div className="row" role="group" aria-label="Habit type">
        <button type="button" className="chip grow" style={{ justifyContent: 'center' }} aria-pressed={kind === 'do'} onClick={() => setKind('do')}>
          Build a habit
        </button>
        <button type="button" className="chip grow" style={{ justifyContent: 'center' }} aria-pressed={kind === 'avoid'} onClick={() => setKind('avoid')}>
          Quit or cut back
        </button>
      </div>
      <div className="field">
        <span className="label">Icon (optional)</span>
        <div className="wrap" role="group" aria-label="Icon">
          {ICONS.map((ic) => (
            <button key={ic} type="button" className="chip chip-sm" aria-pressed={icon === ic} onClick={() => setIcon(icon === ic ? '' : ic)} aria-label={`Icon ${ic}`}>
              <span style={{ fontSize: 18 }}>{ic}</span>
            </button>
          ))}
        </div>
      </div>
      {kind === 'avoid' ? (
        <div className="field">
          <label htmlFor="habit-start">Counting clean days since</label>
          <input id="habit-start" type="date" className="input" value={startDate} max={todayISO()} onChange={(e) => e.target.value && setStartDate(e.target.value)} />
          <span className="tiny muted">Each day counts automatically. If you slip, tap "I slipped" and the count starts again tomorrow.</span>
        </div>
      ) : (
        <>
      <div className="field">
        <span className="label">How often</span>
        <div className="row">
          <button type="button" className="chip grow" style={{ justifyContent: 'center' }} aria-pressed={freqType === 'days'} onClick={() => setFreqType('days')}>
            Specific days
          </button>
          <button type="button" className="chip grow" style={{ justifyContent: 'center' }} aria-pressed={freqType === 'weekly'} onClick={() => setFreqType('weekly')}>
            Times per week
          </button>
        </div>
        {freqType === 'days' ? (
          <div className="strip" role="group" aria-label="Days of the week" style={{ marginTop: 6 }}>
            {WEEKDAY_LETTER.map((l, i) => (
              <button
                key={i}
                type="button"
                className="chip"
                style={{ justifyContent: 'center', padding: 0 }}
                aria-pressed={days.includes(i)}
                aria-label={WEEKDAY_SHORT[i]}
                onClick={() => setDays(days.includes(i) ? days.filter((d) => d !== i) : [...days, i])}
              >
                {l}
              </button>
            ))}
          </div>
        ) : (
          <div className="row-between" style={{ marginTop: 6 }}>
            <span className="small muted">Pick the days as you go</span>
            <Stepper value={times} onChange={setTimes} min={1} max={7} label="times per week" />
          </div>
        )}
      </div>
      <div className="setting-row" style={{ borderBottom: 0, padding: '4px 0' }}>
        <div>
          <div>Track an amount</div>
          <div className="tiny muted">For example 15 minutes of reading</div>
        </div>
        <Switch on={hasQty} onChange={setHasQty} label="Track an amount" />
      </div>
      {hasQty ? (
        <div className="input-row">
          <div className="field">
            <label htmlFor="habit-qty">Target</label>
            <input id="habit-qty" className="input" type="number" inputMode="decimal" min={0} value={qtyTarget} onChange={(e) => setQtyTarget(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="habit-unit">Unit</label>
            <input id="habit-unit" className="input" placeholder="min, pages, glasses" value={qtyUnit} onChange={(e) => setQtyUnit(e.target.value)} />
          </div>
        </div>
      ) : null}
      <div className="setting-row" style={{ borderBottom: 0, padding: '4px 0' }}>
        <div>
          <div>Reminder</div>
          <div className="tiny muted">While the app is open</div>
        </div>
        <Switch
          on={hasReminder}
          onChange={(v) => {
            setHasReminder(v);
            if (v && permissionState() === 'default') void requestPermission();
          }}
          label="Reminder"
        />
      </div>
      {hasReminder ? (
        <div className="field">
          <label htmlFor="habit-rem-time">Remind me at</label>
          <input id="habit-rem-time" type="time" className="input" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
        </div>
      ) : null}
        </>
      )}
      <div className="sheet-actions">
        <button className="btn btn-primary" disabled={!canSave} onClick={save}>
          {existing ? 'Save changes' : 'Add habit'}
        </button>
      </div>
      {existing ? (
        <div className="stack">
          <div className="row">
            {existing.status === 'active' ? (
              <button
                className="btn btn-outline btn-sm grow"
                onClick={() => {
                  setHabitStatus(existing.id, 'paused');
                  toast('Habit paused');
                  onClose();
                }}
              >
                <Pause size={16} /> Pause
              </button>
            ) : (
              <button
                className="btn btn-outline btn-sm grow"
                onClick={() => {
                  setHabitStatus(existing.id, 'active');
                  toast('Habit resumed');
                  onClose();
                }}
              >
                <Play size={16} /> Resume
              </button>
            )}
            {existing.status === 'archived' ? (
              <button
                className="btn btn-outline btn-sm grow"
                onClick={() => {
                  setHabitStatus(existing.id, 'active');
                  toast('Habit restored');
                  onClose();
                }}
              >
                <ArchiveRestore size={16} /> Unarchive
              </button>
            ) : (
              <button
                className="btn btn-outline btn-sm grow"
                onClick={() => {
                  setHabitStatus(existing.id, 'archived');
                  toast('Archived. Its history is kept.');
                  onClose();
                }}
              >
                <Archive size={16} /> Archive
              </button>
            )}
          </div>
          {confirmDelete ? (
            <Confirm
              text="Delete this habit and all of its history? Archiving keeps the history instead."
              confirmLabel="Delete"
              onCancel={() => setConfirmDelete(false)}
              onConfirm={() => {
                deleteHabit(existing.id);
                toast('Habit deleted');
                onClose();
              }}
            />
          ) : (
            <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} /> Delete habit and history
            </button>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

export function HabitAmountSheet({ habitId, date, onClose }: { habitId: string; date: ISODate; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const logHabit = useStore((s) => s.logHabit);
  const unlogHabit = useStore((s) => s.unlogHabit);
  const toast = useStore((s) => s.toast);
  const habit = data.habits.find((h) => h.id === habitId) as Habit | undefined;
  const log = habitLogOn(data, habitId, date);
  const [amount, setAmount] = useState(log?.amount !== undefined ? String(log.amount) : habit?.quantity ? String(habit.quantity.target) : '');
  if (!habit) return null;
  const n = parseFloat(amount);
  const ok = Number.isFinite(n) && n >= 0;
  return (
    <Sheet title={`${habit.icon ? habit.icon + ' ' : ''}${habit.name}`} onClose={onClose}>
      <div className="field">
        <label htmlFor="habit-amount">
          How much? {habit.quantity ? `Target ${habit.quantity.target} ${habit.quantity.unit}` : ''}
        </label>
        <div className="input-row">
          <input id="habit-amount" className="input" type="number" inputMode="decimal" min={0} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          <span className="row muted" style={{ flex: '0 0 auto' }}>
            {habit.quantity?.unit}
          </span>
        </div>
      </div>
      <div className="sheet-actions">
        <button
          className="btn btn-primary"
          disabled={!ok}
          onClick={() => {
            logHabit(habitId, date, n);
            toast(`${habit.name}: ${n} ${habit.quantity?.unit || ''}`.trim());
            onClose();
          }}
        >
          {log ? 'Update' : 'Mark done'}
        </button>
      </div>
      {log ? (
        <button
          className="btn btn-danger btn-sm"
          onClick={() => {
            unlogHabit(habitId, date);
            toast('Check-off removed');
            onClose();
          }}
        >
          Remove this check-off
        </button>
      ) : null}
    </Sheet>
  );
}
