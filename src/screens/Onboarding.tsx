import { useState } from 'react';
import { Droplets, UtensilsCrossed, Dumbbell, Sparkles } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Area } from '../lib/types';
import { BloomMark } from '../components/illustrations';
import { Stepper } from '../components/ui';

const AREAS: { key: Area; label: string; hint: string; icon: JSX.Element }[] = [
  { key: 'water', label: 'Water', hint: 'A daily goal and one-tap logging', icon: <Droplets size={22} /> },
  { key: 'food', label: 'Food journal', hint: 'Meals with a note or a photo', icon: <UtensilsCrossed size={22} /> },
  { key: 'workouts', label: 'Workouts', hint: 'Plan the week, log what you did', icon: <Dumbbell size={22} /> },
  { key: 'habits', label: 'Habits', hint: 'Reading, skincare, anything you choose', icon: <Sparkles size={22} /> },
];

export function Onboarding() {
  const updateSettings = useStore((s) => s.updateSettings);
  const [step, setStep] = useState<1 | 2>(1);
  const [enabled, setEnabled] = useState<Record<Area, boolean>>({ water: true, food: true, workouts: true, habits: true });
  const [waterGoal, setWaterGoal] = useState('2000');
  const [workoutGoal, setWorkoutGoal] = useState(3);
  const anyOn = Object.values(enabled).some(Boolean);
  const needsStep2 = enabled.water || enabled.workouts;

  function finish(skip = false) {
    const n = parseInt(waterGoal, 10);
    updateSettings({
      setupDone: true,
      enabled: skip ? { water: true, food: true, workouts: true, habits: true } : enabled,
      waterGoalMl: !skip && Number.isFinite(n) && n >= 100 ? n : 2000,
      defaultWorkoutGoal: skip ? 3 : workoutGoal,
    });
  }

  return (
    <div className="app">
      <div className="onboard">
        <div className="row" style={{ gap: 8 }}>
          <BloomMark size={32} />
          <span className="eyebrow">Daily Bloom</span>
        </div>
        {step === 1 ? (
          <>
            <h1>What do you want on your home screen?</h1>
            <p className="muted">Pick the areas you care about. You can change this any time in settings.</p>
            <div className="stack">
              {AREAS.map((a) => (
                <button key={a.key} className="area-pick" aria-pressed={enabled[a.key]} onClick={() => setEnabled({ ...enabled, [a.key]: !enabled[a.key] })}>
                  <span className="ic">{a.icon}</span>
                  <span className="grow">
                    <span style={{ fontWeight: 700, display: 'block' }}>{a.label}</span>
                    <span className="small muted">{a.hint}</span>
                  </span>
                  <span className="checkbox" aria-hidden="true" style={enabled[a.key] ? { background: 'var(--berry)', borderColor: 'var(--berry)' } : undefined}>
                    {enabled[a.key] ? '✓' : ''}
                  </span>
                </button>
              ))}
            </div>
            <button className="btn btn-primary btn-block" disabled={!anyOn} onClick={() => (needsStep2 ? setStep(2) : finish())}>
              Continue
            </button>
            <button className="btn btn-ghost btn-block" onClick={() => finish(true)}>
              Skip setup
            </button>
          </>
        ) : (
          <>
            <h1>A couple of goals</h1>
            <p className="muted">Rough numbers are fine. You can adjust them later.</p>
            {enabled.water ? (
              <div className="card">
                <div className="field">
                  <label htmlFor="ob-water">Daily water goal (mL)</label>
                  <input id="ob-water" className="input" type="number" inputMode="numeric" min={100} step={50} value={waterGoal} onChange={(e) => setWaterGoal(e.target.value)} />
                </div>
                <div className="wrap">
                  {[1500, 2000, 2500, 3000].map((v) => (
                    <button key={v} className="chip chip-sm" aria-pressed={waterGoal === String(v)} onClick={() => setWaterGoal(String(v))}>
                      {v} mL
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            {enabled.workouts ? (
              <div className="card">
                <div className="row-between">
                  <div>
                    <div style={{ fontWeight: 700 }}>Workouts per week</div>
                    <div className="small muted">Only completed workouts count</div>
                  </div>
                  <Stepper value={workoutGoal} onChange={setWorkoutGoal} min={0} max={14} label="workouts per week" />
                </div>
              </div>
            ) : null}
            <button className="btn btn-primary btn-block" onClick={() => finish()}>
              Open my planner
            </button>
            <button className="btn btn-ghost btn-block" onClick={() => setStep(1)}>
              Back
            </button>
          </>
        )}
      </div>
    </div>
  );
}
