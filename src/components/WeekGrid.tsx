import { useEffect, useMemo, useRef } from 'react';
import { Check } from 'lucide-react';
import { useStore } from '../lib/store';
import type { ISODate } from '../lib/types';
import { WEEKDAY_SHORT, weekday, toHHMM, formatTimeHHMM } from '../lib/dates';
import { agendaFor, hhmmMinutes, type AgendaItem } from '../lib/selectors';

const HOUR_PX = 48;

interface Placed {
  item: AgendaItem;
  top: number;
  height: number;
  lane: number;
  lanes: number;
}

/** Lays out timed items for one day, splitting overlapping items into side-by-side lanes. */
function placeDay(items: AgendaItem[], startHour: number): Placed[] {
  const timed = items
    .filter((i) => i.start)
    .map((i) => {
      const s = hhmmMinutes(i.start!);
      const e = i.end ? Math.max(hhmmMinutes(i.end), s + 20) : s + 60;
      return { item: i, s, e };
    })
    .sort((a, b) => a.s - b.s || b.e - a.e);
  const out: Placed[] = [];
  let cluster: { item: AgendaItem; s: number; e: number; lane: number }[] = [];
  let clusterEnd = -1;
  const flush = () => {
    const lanes = Math.max(1, ...cluster.map((c) => c.lane + 1));
    for (const c of cluster) {
      out.push({
        item: c.item,
        top: ((c.s - startHour * 60) / 60) * HOUR_PX,
        height: Math.max(22, ((c.e - c.s) / 60) * HOUR_PX - 2),
        lane: c.lane,
        lanes,
      });
    }
    cluster = [];
  };
  for (const t of timed) {
    if (t.s >= clusterEnd && cluster.length) flush();
    const used = new Set(cluster.filter((c) => c.e > t.s).map((c) => c.lane));
    let lane = 0;
    while (used.has(lane)) lane++;
    cluster.push({ ...t, lane });
    clusterEnd = Math.max(clusterEnd, t.e);
  }
  if (cluster.length) flush();
  return out;
}

export function WeekGrid({ days, today, now }: { days: ISODate[]; today: ISODate; now: number }) {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const scroller = useRef<HTMLDivElement>(null);

  const perDay = useMemo(() => days.map((d) => agendaFor(data, d)), [data, days]);
  const earliest = Math.min(7, ...perDay.flat().filter((i) => i.start).map((i) => Math.floor(hhmmMinutes(i.start!) / 60)));
  const latest = Math.max(22, ...perDay.flat().filter((i) => i.end || i.start).map((i) => Math.ceil(hhmmMinutes((i.end || i.start)!) / 60)));
  const startHour = Math.max(0, earliest);
  const endHour = Math.min(24, latest);
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  const nowMin = hhmmMinutes(toHHMM(now));
  const hasAllDay = perDay.some((list) => list.some((i) => !i.start));

  // On narrow screens the grid scrolls sideways: bring today into view and scroll to the morning.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const idx = days.indexOf(today);
    const col = el.querySelector<HTMLElement>(`[data-day="${days[Math.max(0, idx)]}"]`);
    if (col && idx > 0) el.scrollLeft = col.offsetLeft - 44;
  }, [days, today]);

  function open(item: AgendaItem) {
    if (item.kind === 'workout') openSheet({ kind: 'session', sessionId: item.refId });
    else if (item.kind === 'event') openSheet({ kind: 'event', eventId: item.refId, date: item.date });
    else openSheet({ kind: 'event', googleId: item.refId, date: item.date });
  }

  return (
    <div className="wg" ref={scroller}>
      <div className="wg-inner" style={{ ['--days' as string]: days.length }}>
        <div className="wg-corner" />
        {days.map((d) => (
          <div key={d} className={`wg-head ${d === today ? 'today' : ''}`} data-day={d}>
            <span className="l">{WEEKDAY_SHORT[weekday(d)]}</span>
            <span className="n">{Number(d.slice(8))}</span>
          </div>
        ))}

        {hasAllDay ? (
          <>
            <div className="wg-hour wg-allday-label">all day</div>
            {perDay.map((list, i) => (
              <div key={days[i]} className="wg-allday">
                {list
                  .filter((it) => !it.start)
                  .map((it) => (
                    <button key={it.id} className={`wg-chip k-${it.kind} ${it.status === 'done' ? 'done' : ''}`} onClick={() => open(it)} title={it.title}>
                      {it.status === 'done' ? <Check size={11} strokeWidth={3} /> : null}
                      <span className="ellipsis">{it.title}</span>
                    </button>
                  ))}
              </div>
            ))}
          </>
        ) : null}

        <div className="wg-hours" style={{ height: hours.length * HOUR_PX }}>
          {hours.map((h) => (
            <div key={h} className="wg-hour" style={{ height: HOUR_PX }}>
              {String(h).padStart(2, '0')}
            </div>
          ))}
        </div>
        {days.map((d, i) => (
          <div
            key={d}
            className={`wg-col ${d === today ? 'today' : ''} ${d < today ? 'past' : ''}`}
            style={{ height: hours.length * HOUR_PX }}
            onClick={(e) => {
              if (e.target !== e.currentTarget) return;
              const y = e.nativeEvent.offsetY;
              const hour = Math.min(23, startHour + Math.floor(y / HOUR_PX));
              openSheet({ kind: 'quick-add', date: d, start: `${String(hour).padStart(2, '0')}:00` });
            }}
          >
            {hours.map((h) => (
              <div key={h} className="wg-line" style={{ top: (h - startHour) * HOUR_PX }} />
            ))}
            {d === today && nowMin >= startHour * 60 && nowMin <= endHour * 60 ? (
              <div className="wg-now" style={{ top: ((nowMin - startHour * 60) / 60) * HOUR_PX }} aria-label="Now" />
            ) : null}
            {placeDay(perDay[i], startHour).map((p) => (
              <button
                key={p.item.id}
                className={`wg-ev k-${p.item.kind} ${p.item.status === 'done' ? 'done' : ''} ${p.item.status === 'skipped' ? 'skipped' : ''}`}
                style={{
                  top: p.top,
                  height: p.height,
                  left: `calc(${(p.lane / p.lanes) * 100}% + 2px)`,
                  width: `calc(${100 / p.lanes}% - 4px)`,
                  ...(p.item.kind === 'google' && p.item.color ? { ['--gc' as string]: p.item.color } : {}),
                }}
                onClick={() => open(p.item)}
                title={`${p.item.title}${p.item.start ? ' · ' + formatTimeHHMM(p.item.start) : ''}`}
              >
                <span className="t ellipsis">
                  {p.item.status === 'done' ? <Check size={11} strokeWidth={3} /> : null} {p.item.title}
                </span>
                {p.height > 34 ? <span className="s">{formatTimeHHMM(p.item.start!)}</span> : null}
              </button>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
