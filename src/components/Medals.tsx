import { Droplets, Dumbbell, UtensilsCrossed, Sparkles, Flame, Award, ChevronRight } from 'lucide-react';
import { Sheet, Bar } from './ui';
import { useStore } from '../lib/store';
import { medalShelf, nextMedal, weekMedals, type Medal } from '../lib/streaks';
import { weekKey } from '../lib/selectors';
import { useToday } from '../lib/hooks';

const ICONS: Record<string, typeof Award> = {
  hydrated: Droplets,
  moved: Dumbbell,
  journal: UtensilsCrossed,
  habits: Sparkles,
  streak: Flame,
};

export function MedalBadge({ medal, size = 46 }: { medal: Medal; size?: number }) {
  const Icon = ICONS[medal.id] || Award;
  const pct = medal.target ? medal.current / medal.target : 0;
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  return (
    <span className={`medal ${medal.earned ? 'earned' : ''}`} style={{ width: size, height: size }} title={`${medal.name}: ${medal.description}`}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="3" />
        {!medal.earned && pct > 0 ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--berry)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${c * pct} ${c}`}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        ) : null}
      </svg>
      <Icon size={size * 0.42} />
      <span className="sr-only">
        {medal.name}, {medal.earned ? 'earned' : `${medal.current} of ${medal.target}`}
      </span>
    </span>
  );
}

export function MedalsCard() {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const today = useToday();
  const medals = weekMedals(data, weekKey(data, today), today);
  if (!medals.length) return null;
  const earned = medals.filter((m) => m.earned).length;
  const next = nextMedal(medals);
  return (
    <section className="card">
      <div className="card-head">
        <h2>Medals this week</h2>
        <button className="link-btn row" style={{ gap: 2 }} onClick={() => openSheet({ kind: 'medals' })}>
          My medals <ChevronRight size={16} />
        </button>
      </div>
      <div className="medal-row">
        {medals.map((m) => (
          <MedalBadge key={m.id} medal={m} />
        ))}
      </div>
      <p className="small muted">
        {next
          ? `${earned} of ${medals.length} earned. Next up: ${next.next.toLowerCase()} (${next.current} of ${next.target} for ${next.name}).`
          : 'Every medal earned this week. Lovely.'}
      </p>
    </section>
  );
}

export function MedalsSheet({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data);
  const today = useToday();
  const medals = weekMedals(data, weekKey(data, today), today);
  const shelf = medalShelf(data, today);
  return (
    <Sheet title="My medals" onClose={onClose}>
      <div className="card">
        <h3>This week</h3>
        {medals.map((m) => (
          <div className="row" key={m.id} style={{ alignItems: 'flex-start' }}>
            <MedalBadge medal={m} size={40} />
            <div className="grow stack-sm" style={{ gap: 4 }}>
              <div className="row-between">
                <strong>{m.name}</strong>
                <span className={`pill ${m.earned ? 'pill-ok' : ''} tabular`}>{m.earned ? 'Earned' : `${m.current} of ${m.target}`}</span>
              </div>
              <span className="small muted">{m.description}</span>
              {!m.earned ? <Bar value={m.current} max={m.target} /> : null}
            </div>
          </div>
        ))}
      </div>
      <div className="card">
        <h3>All time</h3>
        {shelf.length === 0 ? (
          <p className="small muted">Your first medal shows up here as soon as you earn it.</p>
        ) : (
          shelf.map((s) => (
            <div className="row-between" key={s.id}>
              <span className="row" style={{ gap: 8 }}>
                <Award size={18} color="var(--berry)" /> <span>{s.name}</span>
              </span>
              <span className="small muted tabular">{s.id.startsWith('avoid-') ? s.detail : `${s.count} week${s.count === 1 ? '' : 's'}`}</span>
            </div>
          ))
        )}
      </div>
    </Sheet>
  );
}
