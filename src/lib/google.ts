import type { ExternalEvent, GoogleCalendarInfo, ISODate } from './types';
import { addDays, toHHMM, toISODate, todayISO } from './dates';

/**
 * Read-only Google Calendar sync, entirely in the browser.
 * Uses Google Identity Services for a short-lived access token (scope: calendar.readonly).
 * Nothing is written to Google, and the token is kept in memory only.
 */

const SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';
const API = 'https://www.googleapis.com/calendar/v3';
export const APP_URL = 'https://noamnoy02.github.io/daily-bloom/';

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleAccounts {
  oauth2: {
    initTokenClient: (cfg: {
      client_id: string;
      scope: string;
      callback: (r: TokenResponse) => void;
      error_callback?: (e: { type?: string; message?: string }) => void;
    }) => { requestAccessToken: (o?: { prompt?: string }) => void };
    revoke: (token: string, done?: () => void) => void;
  };
}

declare global {
  interface Window {
    google?: { accounts?: GoogleAccounts };
  }
}

let scriptPromise: Promise<void> | null = null;
let token: { value: string; expires: number } | null = null;

function loadGoogleScript(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.async = true;
      s.onload = () => (window.google?.accounts?.oauth2 ? resolve() : reject(new Error('blocked')));
      s.onerror = () => {
        scriptPromise = null;
        reject(new Error('blocked'));
      };
      document.head.appendChild(s);
      setTimeout(() => {
        if (!window.google?.accounts?.oauth2) {
          scriptPromise = null;
          reject(new Error('blocked'));
        }
      }, 10000);
    });
  }
  return scriptPromise;
}

export class SyncError extends Error {}

/** Opens Google's consent window when needed. Must be called from a click. */
export async function getAccessToken(clientId: string): Promise<string> {
  if (token && token.expires > Date.now()) return token.value;
  try {
    await loadGoogleScript();
  } catch {
    throw new SyncError(`Google sign-in can't load here. Open Daily Bloom at ${APP_URL} to sync your calendar.`);
  }
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts!.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (r) => {
        if (r.error || !r.access_token) {
          reject(new SyncError(r.error_description || `Google sign-in failed (${r.error || 'no token'}).`));
          return;
        }
        token = { value: r.access_token, expires: Date.now() + ((r.expires_in || 3600) - 60) * 1000 };
        resolve(r.access_token);
      },
      error_callback: (e) => {
        if (e.type === 'popup_closed') reject(new SyncError('The Google window was closed before you finished.'));
        else if (e.type === 'popup_failed_to_open') reject(new SyncError('Your browser blocked the Google window. Allow pop-ups and try again.'));
        else reject(new SyncError(e.message || 'Google sign-in failed.'));
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

async function api<T>(path: string, accessToken: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (res.status === 401) {
    token = null;
    throw new SyncError('Your Google session expired. Tap Sync again.');
  }
  if (!res.ok) throw new SyncError(`Google Calendar returned an error (${res.status}).`);
  return res.json() as Promise<T>;
}

interface GCalListItem {
  id: string;
  summary?: string;
  summaryOverride?: string;
  backgroundColor?: string;
  selected?: boolean;
  primary?: boolean;
}

interface GEvent {
  id: string;
  status?: string;
  summary?: string;
  htmlLink?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
}

/** Converts one Google event into day entries in the device's local time. Multi-day all-day events repeat per day. */
export function toLocalEvents(ev: GEvent, cal: { id: string; name: string; color?: string }): ExternalEvent[] {
  if (ev.status === 'cancelled' || !ev.start) return [];
  const base = {
    calendarId: cal.id,
    calendarName: cal.name,
    title: ev.summary?.trim() || '(No title)',
    link: ev.htmlLink,
    color: cal.color,
  };
  if (ev.start.date) {
    const first = ev.start.date;
    const lastExclusive = ev.end?.date || addDays(first, 1);
    const out: ExternalEvent[] = [];
    for (let d = first, i = 0; d < lastExclusive && i < 31; d = addDays(d, 1), i++) {
      out.push({ ...base, id: `${cal.id}:${ev.id}:${d}`, date: d, allDay: true });
    }
    return out;
  }
  if (!ev.start.dateTime) return [];
  const start = new Date(ev.start.dateTime);
  const end = ev.end?.dateTime ? new Date(ev.end.dateTime) : new Date(start.getTime() + 3600000);
  const date = toISODate(start);
  return [
    {
      ...base,
      id: `${cal.id}:${ev.id}`,
      date,
      allDay: false,
      start: toHHMM(start),
      end: toISODate(end) === date ? toHHMM(end) : '23:59',
    },
  ];
}

export interface SyncResult {
  calendars: GoogleCalendarInfo[];
  events: ExternalEvent[];
  lastSync: number;
}

/** Reads your calendars and their events from 30 days back to 90 days ahead. */
export async function syncGoogleCalendar(clientId: string, previous: GoogleCalendarInfo[]): Promise<SyncResult> {
  const accessToken = await getAccessToken(clientId);
  const list = await api<{ items?: GCalListItem[] }>(`/users/me/calendarList?minAccessRole=reader&maxResults=250`, accessToken);
  const prevSel = new Map(previous.map((c) => [c.id, c.selected]));
  const calendars: GoogleCalendarInfo[] = (list.items || []).map((c) => ({
    id: c.id,
    name: c.summaryOverride || c.summary || c.id,
    color: c.backgroundColor,
    selected: prevSel.has(c.id) ? !!prevSel.get(c.id) : !!(c.primary || c.selected),
  }));

  const today: ISODate = todayISO();
  const timeMin = new Date(addDays(today, -30) + 'T00:00:00').toISOString();
  const timeMax = new Date(addDays(today, 90) + 'T00:00:00').toISOString();
  const events: ExternalEvent[] = [];
  for (const cal of calendars.filter((c) => c.selected)) {
    let pageToken: string | undefined;
    for (let page = 0; page < 10; page++) {
      const q = new URLSearchParams({
        singleEvents: 'true',
        orderBy: 'startTime',
        timeMin,
        timeMax,
        maxResults: '2500',
        fields: 'items(id,status,summary,htmlLink,start,end),nextPageToken',
      });
      if (pageToken) q.set('pageToken', pageToken);
      const res = await api<{ items?: GEvent[]; nextPageToken?: string }>(
        `/calendars/${encodeURIComponent(cal.id)}/events?${q}`,
        accessToken,
      );
      for (const ev of res.items || []) events.push(...toLocalEvents(ev, cal));
      pageToken = res.nextPageToken;
      if (!pageToken) break;
    }
  }
  return { calendars, events, lastSync: Date.now() };
}

export function disconnectGoogle(): void {
  const t = token?.value;
  token = null;
  if (t && window.google?.accounts?.oauth2) {
    try {
      window.google.accounts.oauth2.revoke(t);
    } catch {
      /* ignore */
    }
  }
}
