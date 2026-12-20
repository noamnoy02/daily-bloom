import { useState } from 'react';
import { Plus, ChevronDown, ChevronUp } from 'lucide-react';
import { useStore } from '../lib/store';
import { useToday } from '../lib/hooks';
import { HabitRow } from '../components/HabitRow';
import { SUGGESTIONS } from '../components/HabitSheets';
import { Sprout } from '../components/illustrations';

export function HabitsScreen() {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const today = useToday();
  const [showArchived, setShowArchived] = useState(false);
  const active = data.habits.filter((h) => h.status === 'active');
  const paused = data.habits.filter((h) => h.status === 'paused');
  const archived = data.habits.filter((h) => h.status === 'archived');
  const used = new Set(data.habits.map((h) => h.name.toLowerCase()));
  const suggestions = SUGGESTIONS.filter((s) => !used.has(s.name.toLowerCase()));

  return (
    <div className="screen masonry">
      <header className="screen-head span-all">
        <div>
          <span className="eyebrow">Little routines</span>
          <h1>Habits</h1>
        </div>
        <button className="btn btn-primary btn-sm" onClick={() => openSheet({ kind: 'habit' })}>
          <Plus size={16} /> New habit
        </button>
      </header>

      {active.length === 0 ? (
        <div className="card card-soft" style={{ alignItems: 'center', textAlign: 'center' }}>
          <Sprout />
          <h2>Start with one small thing.</h2>
          <p className="muted small">Pick a suggestion below and tweak it, or create your own.</p>
        </div>
      ) : (
        <section className="card">
          <h2>Active</h2>
          <div>
            {active.map((h) => (
              <HabitRow key={h.id} habit={h} date={today} showFrequency onOpen={() => openSheet({ kind: 'habit', habitId: h.id })} />
            ))}
          </div>
          <p className="tiny muted">Tap the circle or the plus to log today. Hold the plus to count faster. Tap a name to edit, pause or archive.</p>
        </section>
      )}

      {suggestions.length > 0 ? (
        <section className="card">
          <h3>Suggestions</h3>
          <div className="wrap">
            {suggestions.map((s) => (
              <button key={s.name} className="chip" onClick={() => openSheet({ kind: 'habit', suggestion: s })}>
                <span>{s.icon}</span> {s.name}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {paused.length > 0 ? (
        <section className="card">
          <h3>Paused</h3>
          <div>
            {paused.map((h) => (
              <button key={h.id} className="entry" onClick={() => openSheet({ kind: 'habit', habitId: h.id })}>
                <span className="grow">
                  {h.icon ? h.icon + ' ' : ''}
                  {h.name}
                </span>
                <span className="pill">Paused</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {archived.length > 0 ? (
        <section className="card">
          <button className="row-between" onClick={() => setShowArchived(!showArchived)} aria-expanded={showArchived}>
            <h3>Archived ({archived.length})</h3>
            {showArchived ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          </button>
          {showArchived ? (
            <div>
              {archived.map((h) => (
                <button key={h.id} className="entry" onClick={() => openSheet({ kind: 'habit', habitId: h.id })}>
                  <span className="grow faint">
                    {h.icon ? h.icon + ' ' : ''}
                    {h.name}
                  </span>
                  <span className="pill">Archived</span>
                </button>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
