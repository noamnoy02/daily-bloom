import type { HHMM, ISODate } from './types';
import { addDays, startOfWeek, toISODate, weekday, fromISODate } from './dates';

export interface QuickAddResult {
  title: string;
  date?: ISODate;
  start?: HHMM;
  end?: HHMM;
  repeatDays?: number[];
  isWorkout: boolean;
}

const DAY_WORDS: [RegExp, number][] = [
  [/^sun(day)?s?$/, 0],
  [/^mon(day)?s?$/, 1],
  [/^tue(s|sday)?s?$/, 2],
  [/^wed(nesday)?s?$/, 3],
  [/^thu(r|rs|rsday)?s?$/, 4],
  [/^fri(day)?s?$/, 5],
  [/^sat(urday)?s?$/, 6],
];

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const WORKOUT_WORDS = [
  'pilates', 'gym', 'yoga', 'run', 'running', 'jog', 'walk', 'workout', 'swim', 'swimming', 'spin', 'cycling',
  'bike', 'barre', 'hiit', 'lift', 'lifting', 'strength', 'stretch', 'stretching', 'boxing', 'dance', 'tennis',
  'climbing', 'crossfit', 'training', 'cardio', 'zumba', 'reformer',
];

function dayOf(word: string): number | null {
  for (const [re, n] of DAY_WORDS) if (re.test(word)) return n;
  return null;
}

function monthOf(word: string): number | null {
  const w = word.slice(0, 3);
  const i = MONTHS.indexOf(w);
  if (i < 0) return null;
  // accept "dec", "december", "sept"
  return word.length === 3 || MONTHS[i].length === 3 ? i : null;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "8am" "8:30pm" "16:00" "4pm" -> HH:MM ; bare numbers only with a meridiem or colon. */
function parseClock(h: string, m: string | undefined, mer: string | undefined): HHMM | null {
  let hour = parseInt(h, 10);
  const min = m ? parseInt(m, 10) : 0;
  if (Number.isNaN(hour) || min > 59) return null;
  if (mer) {
    if (hour < 1 || hour > 12) return null;
    if (mer === 'pm' && hour !== 12) hour += 12;
    if (mer === 'am' && hour === 12) hour = 0;
  } else if (hour > 23) return null;
  return `${pad(hour)}:${pad(min)}`;
}

function nextWeekday(from: ISODate, wd: number, includeToday: boolean): ISODate {
  const diff = (wd - weekday(from) + 7) % 7;
  return addDays(from, diff === 0 && !includeToday ? 7 : diff);
}

/**
 * Turns free text such as "dentist Tue 4pm", "pilates every mon wed 8am",
 * "mom's birthday dec 20" or "team call tomorrow 12:30-13:00" into an entry.
 */
export function parseQuickAdd(
  input: string,
  today: ISODate,
  opts: { weekStartsOn?: number; workoutNames?: string[] } = {},
): QuickAddResult {
  let text = ` ${input.trim()} `;
  const result: QuickAddResult = { title: '', isWorkout: false };
  const remove = (fragment: string) => {
    text = text.replace(fragment, ' ');
  };

  // time ranges: "4-5pm", "4pm-5pm", "16:00-17:30", "9 to 10am"
  const range = text.match(
    /\s(?:at\s+|from\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?=\s)/i,
  );
  if (range && (range[2] || range[3] || range[5] || range[6])) {
    const mer2 = range[6]?.toLowerCase();
    const mer1 = range[3]?.toLowerCase() || (mer2 && !range[2] ? mer2 : undefined);
    const s = parseClock(range[1], range[2], mer1);
    const e = parseClock(range[4], range[5], mer2);
    if (s && e) {
      result.start = s;
      result.end = e;
      remove(range[0]);
    }
  }

  // single time: "8am", "8:30", "at 8", "16:00"
  if (!result.start) {
    const t =
      text.match(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=\s)/i) ||
      text.match(/\s(?:at\s+)?(\d{1,2}):(\d{2})()(?=\s)/i) ||
      text.match(/\sat\s+(\d{1,2})()()(?=\s)/i);
    if (t) {
      const clock = parseClock(t[1], t[2] || undefined, t[3] ? t[3].toLowerCase() : undefined);
      if (clock) {
        result.start = clock;
        remove(t[0]);
      }
    }
  }

  // repeating: "every mon wed", "every weekday", "every day"
  const every = text.match(/\severy\s+((?:[a-z]+(?:,|\s+and\s+|\s+|&))*[a-z]+)(?=\s)/i);
  if (every) {
    const words = every[1].toLowerCase().split(/[\s,&]+|\s+and\s+/).filter(Boolean);
    const days = new Set<number>();
    const used: string[] = [];
    for (const w of words) {
      if (w === 'and') continue;
      if (w === 'day' || w === 'daily') [0, 1, 2, 3, 4, 5, 6].forEach((d) => days.add(d));
      else if (w === 'weekday' || w === 'weekdays') [1, 2, 3, 4, 5].forEach((d) => days.add(d));
      else if (w === 'weekend' || w === 'weekends') [0, 6].forEach((d) => days.add(d));
      else {
        const d = dayOf(w);
        if (d === null) break;
        days.add(d);
      }
      used.push(w);
    }
    if (days.size) {
      result.repeatDays = [...days].sort((a, b) => a - b);
      // first occurrence on or after today
      const first = Array.from({ length: 7 }, (_, i) => addDays(today, i)).find((d) => days.has(weekday(d)));
      result.date = first;
      const re = new RegExp(`\\severy\\s+${used.map((u) => u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('[\\s,&]+(?:and\\s+)?')}`, 'i');
      text = text.replace(re, ' ');
    }
  }

  if (!result.date) {
    const lower = text.toLowerCase();
    let m: RegExpMatchArray | null;
    if ((m = lower.match(/\s(today|tonight)(?=\s)/))) {
      result.date = today;
      text = text.slice(0, m.index!) + ' ' + text.slice(m.index! + m[0].length);
    } else if ((m = lower.match(/\s(tomorrow|tmrw|tmr)(?=\s)/))) {
      result.date = addDays(today, 1);
      text = text.slice(0, m.index!) + ' ' + text.slice(m.index! + m[0].length);
    } else if (
      (m = lower.match(
        /\s(?:on\s+)?(next\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)(?=\s)/,
      ))
    ) {
      const wd = dayOf(m[2])!;
      if (m[1]) {
        const nextWeekStart = addDays(startOfWeek(today, opts.weekStartsOn ?? 0), 7);
        result.date = nextWeekday(nextWeekStart, wd, true);
      } else {
        result.date = nextWeekday(today, wd, true);
      }
      text = text.slice(0, m.index!) + ' ' + text.slice(m.index! + m[0].length);
    }
    if (!result.date) {
      // "dec 20", "december 20th", "20 dec", "20/12"
      const md =
        text.match(/\s(?:on\s+)?([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?=\s)/i) ||
        null;
      const dm = text.match(/\s(?:on\s+)?(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]{3,9})(?=\s)/i);
      const slash = text.match(/\s(?:on\s+)?(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?(?=\s)/);
      let month: number | null = null;
      let dayNum = 0;
      let year: number | null = null;
      let frag = '';
      if (md && monthOf(md[1].toLowerCase()) !== null) {
        month = monthOf(md[1].toLowerCase());
        dayNum = parseInt(md[2], 10);
        frag = md[0];
      } else if (dm && monthOf(dm[2].toLowerCase()) !== null) {
        month = monthOf(dm[2].toLowerCase());
        dayNum = parseInt(dm[1], 10);
        frag = dm[0];
      } else if (slash) {
        dayNum = parseInt(slash[1], 10);
        month = parseInt(slash[2], 10) - 1;
        if (slash[3]) year = slash[3].length === 2 ? 2000 + parseInt(slash[3], 10) : parseInt(slash[3], 10);
        frag = slash[0];
      }
      if (month !== null && month >= 0 && month < 12 && dayNum >= 1 && dayNum <= 31) {
        const t = fromISODate(today);
        let y = year ?? t.getFullYear();
        let candidate = toISODate(new Date(y, month, dayNum));
        if (year === null && candidate < today) candidate = toISODate(new Date(++y, month, dayNum));
        result.date = candidate;
        remove(frag);
      }
    }
  }

  // title: what is left, minus filler words at the edges
  let title = text
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(on|at|every|from)\s+/i, '')
    .replace(/\s+(on|at|every|from|-)$/i, '')
    .trim();
  if (title) title = title[0].toUpperCase() + title.slice(1);
  result.title = title;

  const lowerTitle = title.toLowerCase();
  const plans = (opts.workoutNames || []).map((n) => n.toLowerCase());
  result.isWorkout =
    WORKOUT_WORDS.some((w) => new RegExp(`\\b${w}\\b`).test(lowerTitle)) || plans.some((p) => p && lowerTitle.includes(p));
  return result;
}
