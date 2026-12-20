import { useState } from 'react';
import { RefreshCw, Unplug, ChevronDown, ChevronUp } from 'lucide-react';
import { Switch, Confirm } from './ui';
import { useStore } from '../lib/store';
import { syncGoogleCalendar, disconnectGoogle, SyncError, APP_URL } from '../lib/google';
import { formatTime, relativeDay, toISODate } from '../lib/dates';
import { useToday } from '../lib/hooks';

const inFrame = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

export function CalendarSettings() {
  const google = useStore((s) => s.data.google);
  const setGoogle = useStore((s) => s.setGoogle);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const [clientId, setClientId] = useState(google.clientId || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(!google.clientId);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const idLooksRight = /\.apps\.googleusercontent\.com$/.test(clientId.trim());

  async function sync() {
    const id = clientId.trim();
    if (!idLooksRight) return;
    setBusy(true);
    setError(null);
    try {
      if (id !== google.clientId) setGoogle({ clientId: id });
      const r = await syncGoogleCalendar(id, google.calendars);
      setGoogle({ clientId: id, calendars: r.calendars, events: r.events, lastSync: r.lastSync, connected: true });
      toast(`Synced ${r.events.length} event${r.events.length === 1 ? '' : 's'} from Google`);
      setShowHelp(false);
    } catch (e) {
      setError(e instanceof SyncError ? e.message : 'Sync failed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card">
      <h3>Calendars</h3>
      <p className="small muted">
        See your Google Calendar events next to your workouts on My Week and Today. Daily Bloom only reads your calendar and never changes it.
      </p>
      <p className="tiny muted">
        Samsung Calendar: events you save to your Google account in the Samsung app show up here too. Samsung-only calendars can't be read from the web.
      </p>

      {inFrame ? (
        <p className="small inset">
          Calendar sync works in the installed app. Open <a href={APP_URL} target="_blank" rel="noopener noreferrer">{APP_URL}</a> on your phone and add it to your home screen.
        </p>
      ) : (
        <>
          {google.connected ? (
            <div className="stack-sm">
              <div className="row-between">
                <span className="small">
                  <span className="pill pill-ok">Connected</span>{' '}
                  {google.lastSync ? (
                    <span className="muted">
                      Last synced {relativeDay(toISODate(google.lastSync), today).toLowerCase()} at {formatTime(google.lastSync)}
                    </span>
                  ) : null}
                </span>
              </div>
              {google.calendars.map((c) => (
                <div className="setting-row" key={c.id} style={{ padding: '8px 0' }}>
                  <span className="row" style={{ gap: 8, minWidth: 0 }}>
                    <span className="cal-dot" style={{ background: c.color || 'var(--rose)' }} />
                    <span className="ellipsis">{c.name}</span>
                  </span>
                  <Switch
                    on={c.selected}
                    onChange={(v) => setGoogle({ calendars: google.calendars.map((x) => (x.id === c.id ? { ...x, selected: v } : x)) })}
                    label={`Show ${c.name}`}
                  />
                </div>
              ))}
              {google.calendars.some((c) => c.selected && !google.events.some((e) => e.calendarId === c.id)) ? (
                <span className="tiny muted">Tap Sync now to load events for calendars you just turned on.</span>
              ) : null}
            </div>
          ) : null}

          <div className="field">
            <label htmlFor="google-client-id">Google client ID</label>
            <input
              id="google-client-id"
              className="input"
              placeholder="1234-abc.apps.googleusercontent.com"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            {clientId && !idLooksRight ? <span className="tiny" style={{ color: 'var(--warn)' }}>A client ID ends in .apps.googleusercontent.com</span> : null}
          </div>
          <div className="wrap">
            <button className="btn btn-primary btn-sm" disabled={!idLooksRight || busy} onClick={() => void sync()}>
              <RefreshCw size={16} className={busy ? 'spin' : ''} /> {google.connected ? 'Sync now' : 'Connect and sync'}
            </button>
            {google.connected ? (
              <button className="btn btn-outline btn-sm" onClick={() => setConfirmDisconnect(true)}>
                <Unplug size={16} /> Disconnect
              </button>
            ) : null}
          </div>
          {error ? (
            <p className="small" style={{ color: 'var(--warn)' }}>
              {error}
            </p>
          ) : null}
          {confirmDisconnect ? (
            <Confirm
              text="Disconnect Google Calendar? Its events disappear from Daily Bloom. Your Google calendar is not touched."
              confirmLabel="Disconnect"
              onCancel={() => setConfirmDisconnect(false)}
              onConfirm={() => {
                disconnectGoogle();
                setGoogle({ connected: false, calendars: [], events: [], lastSync: undefined });
                setConfirmDisconnect(false);
                toast('Google Calendar disconnected');
              }}
            />
          ) : null}

          <button className="link-btn row" style={{ gap: 4, alignSelf: 'flex-start' }} onClick={() => setShowHelp(!showHelp)} aria-expanded={showHelp}>
            {showHelp ? <ChevronUp size={16} /> : <ChevronDown size={16} />} How to get a client ID (free, about 5 minutes)
          </button>
          {showHelp ? (
            <ol className="small help-steps">
              <li>
                Open <a href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener noreferrer">Google Cloud Console</a> and create a project. Any name works.
              </li>
              <li>
                Open <a href="https://console.cloud.google.com/apis/library/calendar-json.googleapis.com" target="_blank" rel="noopener noreferrer">Google Calendar API</a> and press Enable.
              </li>
              <li>
                Open the <a href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener noreferrer">OAuth consent screen</a>, choose External, and add your own Gmail under Test users.
              </li>
              <li>
                Open <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer">Credentials</a>, choose Create credentials, then OAuth client ID, then Web application.
              </li>
              <li>
                Under Authorized JavaScript origins, add <code>https://noamnoy02.github.io</code>. Save.
              </li>
              <li>Copy the Client ID, paste it above, and tap Connect and sync.</li>
            </ol>
          ) : null}
        </>
      )}
    </div>
  );
}
