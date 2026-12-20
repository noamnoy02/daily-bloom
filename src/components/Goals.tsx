import { useState } from 'react';
import { Activity, Apple, Moon, Leaf, PiggyBank, Briefcase, Heart, Sprout as SproutIcon, Plus, Trash2, Link2 } from 'lucide-react';
import { Sheet, Checkbox, Confirm } from './ui';
import { useStore } from '../lib/store';
import type { Goal, LifeArea } from '../lib/types';
import { habitWeekProgress, weekKey } from '../lib/selectors';
import { habitStreak } from '../lib/streaks';
import { useToday } from '../lib/hooks';

export const AREAS: { id: LifeArea; name: string; long: string; Icon: typeof Activity }[] = [
  { id: 'body', name: 'Body', long: 'Move my body', Icon: Activity },
  { id: 'food', name: 'Food', long: 'Food & water', Icon: Apple },
  { id: 'sleep', name: 'Sleep', long: 'Sleep', Icon: Moon },
  { id: 'mind', name: 'Mind', long: 'Calm mind', Icon: Leaf },
  { id: 'money', name: 'Money', long: 'Money', Icon: PiggyBank },
  { id: 'work', name: 'Work', long: 'Work & study', Icon: Briefcase },
  { id: 'people', name: 'People', long: 'People I love', Icon: Heart },
  { id: 'growth', name: 'Growth', long: 'Growth & fun', Icon: SproutIcon },
];

export const areaInfo = (id: LifeArea) => AREAS.find((a) => a.id === id)!;

export const GOAL_SUGGESTIONS: { title: string; area: LifeArea }[] = [
  { title: 'Pilates or strength 3x a week', area: 'body' },
  { title: '8,000 steps a day', area: 'body' },
  { title: '2 litres of water a day', area: 'food' },
  { title: 'Protein with every meal', area: 'food' },
  { title: 'In bed by 11', area: 'sleep' },
  { title: 'No phone 30 min before bed', area: 'sleep' },
  { title: 'Journal for 5 minutes', area: 'mind' },
  { title: 'One day off social media a week', area: 'mind' },
  { title: 'Save 10% of what comes in', area: 'money' },
  { title: 'Call someone I love every week', area: 'people' },
];

/** Plan for next year in December, otherwise for this year. */
export function defaultGoalYear(today: string): number {
  const [y, m] = today.split('-').map(Number);
  return m === 12 ? y + 1 : y;
}

function polar(cx: number, cy: number, r: number, angle: number) {
  return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
}

function wedge(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number): string {
  const [x0, y0] = polar(cx, cy, r1, a0);
  const [x1, y1] = polar(cx, cy, r1, a1);
  const [x2, y2] = polar(cx, cy, r0, a1);
  const [x3, y3] = polar(cx, cy, r0, a0);
  return `M${x0},${y0} A${r1},${r1} 0 0 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 0 0 ${x3},${y3} Z`;
}

const NO_RATINGS: Partial<Record<LifeArea, number>> = {};

export function LifeWheel({ year, size = 280 }: { year: number; size?: number }) {
  const ratings = useStore((s) => s.data.lifeWheel[year]) || NO_RATINGS;
  const openSheet = useStore((s) => s.openSheet);
  const cx = 150;
  const cy = 150;
  const inner = 26;
  const outer = 112;
  const step = (Math.PI * 2) / AREAS.length;
  const rated = AREAS.filter((a) => ratings[a.id] !== undefined);
  const avg = rated.length ? rated.reduce((s, a) => s + (ratings[a.id] || 0), 0) / rated.length : null;

  return (
    <svg viewBox="-28 -6 356 312" width="100%" style={{ maxWidth: size + 60, display: 'block', margin: '0 auto' }} role="group" aria-label={`Life wheel for ${year}`}>
      {AREAS.map((a, i) => {
        const a0 = -Math.PI / 2 + i * step + 0.02;
        const a1 = a0 + step - 0.04;
        const v = ratings[a.id];
        const r = inner + ((v ?? 0) / 10) * (outer - inner);
        const [lx, ly] = polar(cx, cy, outer + 22, a0 + step / 2 - 0.02);
        return (
          <g
            key={a.id}
            role="button"
            tabIndex={0}
            aria-label={`${a.long}: ${v === undefined ? 'not rated' : v + ' out of 10'}. Rate it.`}
            style={{ cursor: 'pointer' }}
            onClick={() => openSheet({ kind: 'wheel', year, area: a.id })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') openSheet({ kind: 'wheel', year, area: a.id });
            }}
          >
            <path d={wedge(cx, cy, inner, outer, a0, a1)} fill="var(--surface-2)" stroke="var(--line)" strokeWidth="1" />
            {v ? <path d={wedge(cx, cy, inner, r, a0, a1)} fill="var(--rose)" stroke="var(--berry)" strokeWidth="1.5" /> : null}
            <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="var(--muted)" fontFamily="var(--font-body)">
              {a.name}
            </text>
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r={inner - 2} fill="var(--surface)" stroke="var(--line)" />
      <text x={cx} y={cy + 1} textAnchor="middle" dominantBaseline="middle" fontSize="15" fontWeight="800" fill="var(--plum)" fontFamily="var(--font-display)">
        {avg === null ? '–' : avg.toFixed(1)}
      </text>
    </svg>
  );
}

export function WheelSheet({ year, area, onClose }: { year: number; area: LifeArea; onClose: () => void }) {
  const current = useStore((s) => s.data.lifeWheel[year]?.[area]);
  const setWheel = useStore((s) => s.setWheel);
  const [v, setV] = useState(current ?? 5);
  const info = areaInfo(area);
  return (
    <Sheet title={info.long} onClose={onClose}>
      <p className="muted small">How does this part of your life feel right now? 0 is rough, 10 is great. Re-rate it whenever things change.</p>
      <div className="row" style={{ justifyContent: 'center' }}>
        <span className="big-num" style={{ fontSize: 48 }}>
          {v}
        </span>
        <span className="muted">/ 10</span>
      </div>
      <input
        id="wheel-range"
        type="range"
        min={0}
        max={10}
        step={1}
        value={v}
        onChange={(e) => setV(Number(e.target.value))}
        aria-label={`${info.long} rating`}
        className="range"
      />
      <div className="sheet-actions">
        <button
          className="btn btn-primary"
          onClick={() => {
            setWheel(year, area, v);
            onClose();
          }}
        >
          Save
        </button>
      </div>
    </Sheet>
  );
}

export function GoalProgress({ goal }: { goal: Goal }) {
  const data = useStore((s) => s.data);
  const today = useToday();
  const habit = goal.habitId ? data.habits.find((h) => h.id === goal.habitId) : undefined;
  if (!habit) return null;
  const p = habitWeekProgress(data, habit, weekKey(data, today), today);
  const s = habitStreak(data, habit, today);
  return (
    <span className="small muted row" style={{ gap: 4 }}>
      <Link2 size={12} /> {habit.name}:{' '}
      {habit.kind === 'avoid' ? `${s.count} clean days` : `${p.done} of ${p.target} this week`}
      {habit.kind !== 'avoid' && s.count > 1 ? ` · ${s.count}-${s.unit} streak` : ''}
    </span>
  );
}

export function GoalSheet({
  goalId,
  year,
  suggestion,
  onClose,
}: {
  goalId?: string;
  year: number;
  suggestion?: { title: string; area: LifeArea };
  onClose: () => void;
}) {
  const data = useStore((s) => s.data);
  const upsertGoal = useStore((s) => s.upsertGoal);
  const deleteGoal = useStore((s) => s.deleteGoal);
  const toast = useStore((s) => s.toast);
  const existing = goalId ? data.goals.find((g) => g.id === goalId) : undefined;
  const [title, setTitle] = useState(existing?.title || suggestion?.title || '');
  const [area, setArea] = useState<LifeArea>(existing?.area || suggestion?.area || 'body');
  const [habitId, setHabitId] = useState(existing?.habitId || '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const habits = data.habits.filter((h) => h.status !== 'archived');

  return (
    <Sheet title={existing ? 'Edit goal' : `New goal for ${year}`} onClose={onClose}>
      <div className="field">
        <label htmlFor="goal-title">Goal</label>
        <input id="goal-title" className="input" placeholder="Read 12 books" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={!existing && !suggestion} />
      </div>
      <div className="field">
        <span className="label">Life area</span>
        <div className="wrap" role="group" aria-label="Life area">
          {AREAS.map((a) => (
            <button key={a.id} type="button" className="chip chip-sm" aria-pressed={area === a.id} onClick={() => setArea(a.id)}>
              <a.Icon size={14} /> {a.long}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label htmlFor="goal-habit">Track it with a habit (optional)</label>
        <select id="goal-habit" className="select" value={habitId} onChange={(e) => setHabitId(e.target.value)}>
          <option value="">No habit, I'll tick it off myself</option>
          {habits.map((h) => (
            <option key={h.id} value={h.id}>
              {h.icon ? h.icon + ' ' : ''}
              {h.name}
            </option>
          ))}
        </select>
        <span className="tiny muted">Linked goals show that habit's weekly progress and streak.</span>
      </div>
      <div className="sheet-actions">
        <button
          className="btn btn-primary"
          disabled={!title.trim()}
          onClick={() => {
            upsertGoal({ id: existing?.id, title: title.trim(), area, year: existing?.year || year, habitId: habitId || undefined, done: existing?.done, doneAt: existing?.doneAt });
            toast(existing ? 'Goal updated' : 'Goal added');
            onClose();
          }}
        >
          {existing ? 'Save' : 'Add goal'}
        </button>
      </div>
      {existing ? (
        confirmDelete ? (
          <Confirm
            text="Delete this goal?"
            confirmLabel="Delete"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              const copy = { ...existing };
              deleteGoal(existing.id);
              toast('Goal deleted', 'Undo', () => upsertGoal(copy));
              onClose();
            }}
          />
        ) : (
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} /> Delete goal
          </button>
        )
      ) : null}
    </Sheet>
  );
}

export function GoalsScreen() {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const toggleGoal = useStore((s) => s.toggleGoal);
  const today = useToday();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(defaultGoalYear(today));
  const [filter, setFilter] = useState<LifeArea | 'all'>('all');
  const goals = data.goals.filter((g) => g.year === year);
  const shown = filter === 'all' ? goals : goals.filter((g) => g.area === filter);
  const doneCount = goals.filter((g) => g.done).length;
  const used = new Set(goals.map((g) => g.title.toLowerCase()));
  const suggestions = GOAL_SUGGESTIONS.filter((s) => !used.has(s.title.toLowerCase()));
  const years = [...new Set([thisYear, thisYear + 1, ...data.goals.map((g) => g.year)])].sort();

  return (
    <div className="screen masonry">
      <header className="screen-head span-all">
        <div>
          <span className="eyebrow">Plan your {year}</span>
          <h1>Goals</h1>
        </div>
        <div className="row" role="group" aria-label="Year">
          {years.map((y) => (
            <button key={y} className="chip chip-sm" aria-pressed={y === year} onClick={() => setYear(y)}>
              {y}
            </button>
          ))}
        </div>
      </header>

      <section className="card">
        <div className="card-head">
          <h2>Your life wheel</h2>
        </div>
        <LifeWheel year={year} />
        <p className="small muted">Tap an area to rate how it feels right now. The middle shows your average, so you can see which areas want more attention.</p>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Top goals for {year}</h2>
          {goals.length ? (
            <span className="pill pill-berry tabular">
              {doneCount} of {goals.length} done
            </span>
          ) : null}
        </div>
        {goals.length > 1 ? (
          <div className="wrap">
            <button className="chip chip-sm" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
              All
            </button>
            {AREAS.filter((a) => goals.some((g) => g.area === a.id)).map((a) => (
              <button key={a.id} className="chip chip-sm" aria-pressed={filter === a.id} onClick={() => setFilter(a.id)}>
                <a.Icon size={13} /> {a.name}
              </button>
            ))}
          </div>
        ) : null}
        {shown.length === 0 ? (
          <p className="muted small">{goals.length ? 'No goals in this area yet.' : 'Write down a few things you want from this year. Small and specific works best.'}</p>
        ) : (
          <div>
            {shown.map((g) => {
              const info = areaInfo(g.area);
              return (
                <div className="check-row" key={g.id}>
                  {g.habitId ? (
                    <span className="checkbox" aria-hidden="true" style={{ borderStyle: 'dashed' }}>
                      <info.Icon size={14} color="var(--berry)" />
                    </span>
                  ) : (
                    <Checkbox checked={!!g.done} onChange={() => toggleGoal(g.id)} label={`${g.title}${g.done ? ', done' : ''}`} />
                  )}
                  <button className="grow stack-sm" style={{ textAlign: 'left', gap: 2, minWidth: 0 }} onClick={() => openSheet({ kind: 'goal', goalId: g.id, year })}>
                    <span className={g.done ? 'done-text' : ''} style={{ fontWeight: 600 }}>
                      {g.title}
                    </span>
                    {g.habitId ? <GoalProgress goal={g} /> : <span className="small muted">{info.long}</span>}
                  </button>
                </div>
              );
            })}
          </div>
        )}
        <button className="btn btn-primary btn-block" onClick={() => openSheet({ kind: 'goal', year })}>
          <Plus size={16} /> Add a goal
        </button>
      </section>

      {suggestions.length ? (
        <section className="card">
          <h3>Ideas to start from</h3>
          <div className="wrap">
            {suggestions.map((s) => {
              const Icon = areaInfo(s.area).Icon;
              return (
                <button key={s.title} className="chip chip-sm" onClick={() => openSheet({ kind: 'goal', year, suggestion: s })}>
                  <Icon size={13} /> {s.title}
                </button>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
