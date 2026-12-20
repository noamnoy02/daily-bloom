import type { ISODate, HHMM } from './types';

const pad = (n: number) => String(n).padStart(2, '0');

export function toISODate(d: Date | number): ISODate {
  const date = typeof d === 'number' ? new Date(d) : d;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(now: number = Date.now()): ISODate {
  return toISODate(now);
}

export function addDays(iso: ISODate, n: number): ISODate {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function diffDays(a: ISODate, b: ISODate): number {
  const ms = fromISODate(b).getTime() - fromISODate(a).getTime();
  return Math.round(ms / 86400000);
}

export function weekday(iso: ISODate): number {
  return fromISODate(iso).getDay();
}

export function startOfWeek(iso: ISODate, weekStartsOn: number): ISODate {
  const wd = weekday(iso);
  const back = (wd - weekStartsOn + 7) % 7;
  return addDays(iso, -back);
}

export function weekDays(weekStart: ISODate): ISODate[] {
  return Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
}

export function toHHMM(d: Date | number): HHMM {
  const date = typeof d === 'number' ? new Date(d) : d;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function hhmmToMinutes(t: HHMM): number {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + (m || 0);
}

export function combine(iso: ISODate, time: HHMM): number {
  const d = fromISODate(iso);
  const [h, m] = time.split(':').map(Number);
  d.setHours(h, m || 0, 0, 0);
  return d.getTime();
}

export function formatTime(at: number): string {
  return new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatTimeHHMM(t: HHMM): string {
  const [h, m] = t.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m || 0, 0, 0);
  return formatTime(d.getTime());
}

export function formatLongDate(iso: ISODate): string {
  return fromISODate(iso).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}

export function formatShortDate(iso: ISODate): string {
  return fromISODate(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

export function formatMonthDay(iso: ISODate): string {
  return fromISODate(iso).toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function relativeDay(iso: ISODate, today: ISODate): string {
  const diff = diffDays(today, iso);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatShortDate(iso);
}

export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const WEEKDAY_LETTER = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Local datetime string for <input type="datetime-local"> */
export function toDateTimeLocal(at: number): string {
  const d = new Date(at);
  return `${toISODate(d)}T${toHHMM(d)}`;
}

export function fromDateTimeLocal(s: string): number {
  const [date, time] = s.split('T');
  return combine(date, time || '00:00');
}
