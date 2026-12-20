import { useState } from 'react';
import { Trash2, Check } from 'lucide-react';
import { Sheet } from './ui';
import { useStore } from '../lib/store';
import { formatTime, fromDateTimeLocal, toDateTimeLocal, addDays, relativeDay, toISODate } from '../lib/dates';
import { waterEntriesForDay, waterTotalForDay } from '../lib/selectors';
import { useToday } from '../lib/hooks';

export function WaterCustomSheet({ onClose }: { onClose: () => void }) {
  const addWater = useStore((s) => s.addWater);
  const removeWater = useStore((s) => s.removeWater);
  const toast = useStore((s) => s.toast);
  const [ml, setMl] = useState('');
  const [atStr, setAtStr] = useState(toDateTimeLocal(Date.now()));
  const n = parseInt(ml, 10);
  const ok = Number.isFinite(n) && n > 0 && n <= 5000;
  function save() {
    if (!ok) return;
    const id = addWater(n, fromDateTimeLocal(atStr));
    toast(`Added ${n} mL`, 'Undo', () => removeWater(id));
    onClose();
  }
  return (
    <Sheet title="Add water" onClose={onClose}>
      <div className="wrap">
        {[100, 150, 330, 750, 1000].map((v) => (
          <button key={v} type="button" className="chip" aria-pressed={n === v} onClick={() => setMl(String(v))}>
            {v} mL
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="water-ml">Amount in mL</label>
        <input
          id="water-ml"
          className="input"
          type="number"
          inputMode="numeric"
          min={1}
          max={5000}
          placeholder="e.g. 400"
          value={ml}
          onChange={(e) => setMl(e.target.value)}
          autoFocus
        />
      </div>
      <div className="field">
        <label htmlFor="water-at">When</label>
        <input id="water-at" type="datetime-local" className="input" value={atStr} onChange={(e) => setAtStr(e.target.value)} />
      </div>
      <div className="sheet-actions">
        <button className="btn btn-primary" disabled={!ok} onClick={save}>
          Add {ok ? `${n} mL` : 'water'}
        </button>
      </div>
    </Sheet>
  );
}

export function WaterHistorySheet({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data);
  const removeWater = useStore((s) => s.removeWater);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const goal = data.settings.waterGoalMl;
  const todays = waterEntriesForDay(data, today);
  const pastDays = Array.from({ length: 14 }, (_, i) => addDays(today, -(i + 1)));
  const [showDay, setShowDay] = useState<string | null>(null);

  return (
    <Sheet title="Water history" onClose={onClose}>
      <div className="card">
        <div className="card-head">
          <h3>Today</h3>
          <span className="pill pill-berry tabular">
            {waterTotalForDay(data, today)} / {goal} mL
          </span>
        </div>
        {todays.length === 0 ? (
          <p className="muted small">Nothing logged yet today.</p>
        ) : (
          <div>
            {todays.map((w) => (
              <div className="entry" key={w.id}>
                <span className="entry-time">{formatTime(w.at)}</span>
                <span className="grow tabular">{w.ml} mL</span>
                <button
                  className="icon-btn icon-btn-plain"
                  aria-label={`Delete ${w.ml} mL at ${formatTime(w.at)}`}
                  onClick={() => {
                    removeWater(w.id);
                    toast('Drink removed');
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="card">
        <h3>Previous days</h3>
        <div>
          {pastDays.map((day) => {
            const total = waterTotalForDay(data, day);
            const entries = waterEntriesForDay(data, day);
            const reached = total >= goal;
            return (
              <div key={day}>
                <button className="entry" onClick={() => setShowDay(showDay === day ? null : day)}>
                  <span className="grow">{relativeDay(day, today)}</span>
                  <span className={`pill ${reached ? 'pill-ok' : ''} tabular`}>
                    {reached ? <Check size={12} /> : null} {total} mL
                  </span>
                </button>
                {showDay === day ? (
                  <div className="inset" style={{ marginBottom: 8 }}>
                    {entries.length === 0 ? (
                      <p className="small muted">No drinks logged.</p>
                    ) : (
                      entries.map((w) => (
                        <div className="row-between small" key={w.id} style={{ padding: '4px 0' }}>
                          <span className="muted">{formatTime(w.at)}</span>
                          <span className="tabular">{w.ml} mL</span>
                          <button
                            className="link-btn"
                            onClick={() => {
                              removeWater(w.id);
                              toast('Drink removed');
                            }}
                          >
                            Remove
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}

export { toISODate };
