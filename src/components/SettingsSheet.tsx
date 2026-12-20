import { useEffect, useState } from 'react';
import { Bell, BellOff, Download, Copy, Trash2, Upload } from 'lucide-react';
import { Sheet, Switch, Stepper, Confirm } from './ui';
import { useStore } from '../lib/store';
import type { Area } from '../lib/types';
import { WEEKDAY_LONG, formatTime, relativeDay, toISODate } from '../lib/dates';
import { nextWaterReminder } from '../lib/reminders';
import { notificationSupport, permissionState, requestPermission, type PermissionState } from '../lib/notify';
import { storageMode, parseBackup, type BackupSummary } from '../lib/persist';
import { CalendarSettings } from './CalendarSettings';
import type { AppData } from '../lib/types';
import { useNow, useToday } from '../lib/hooks';

const AREAS: { key: Area; label: string; hint: string }[] = [
  { key: 'water', label: 'Water', hint: 'Daily goal, quick add, reminders' },
  { key: 'food', label: 'Food journal', hint: 'Meals with notes and photos' },
  { key: 'workouts', label: 'Workouts', hint: 'Plans, schedule, weekly goal' },
  { key: 'habits', label: 'Habits', hint: 'Recurring things you care about' },
];

const INTERVALS = [30, 45, 60, 90, 120, 180, 240];

function permissionLabel(p: PermissionState): string {
  switch (p) {
    case 'granted':
      return 'Allowed';
    case 'denied':
      return 'Blocked in browser settings';
    case 'default':
      return 'Not asked yet';
    default:
      return 'Not supported here';
  }
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function SettingsSheet({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data);
  const updateSettings = useStore((s) => s.updateSettings);
  const setAreaEnabled = useStore((s) => s.setAreaEnabled);
  const setWaterReminder = useStore((s) => s.setWaterReminder);
  const resetAll = useStore((s) => s.resetAll);
  const toast = useStore((s) => s.toast);
  const today = useToday();
  const now = useNow(30000);
  const st = data.settings;
  const [perm, setPerm] = useState<PermissionState>(permissionState());
  const [goalStr, setGoalStr] = useState(String(st.waterGoalMl));
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<{ data: AppData; summary: BackupSummary } | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const importData = useStore((s) => s.importData);

  async function pickBackup(file: File | undefined) {
    setRestoreError(null);
    setPendingRestore(null);
    if (!file) return;
    const result = parseBackup(await file.text());
    if ('error' in result) setRestoreError(result.error);
    else setPendingRestore(result);
  }
  useEffect(() => setGoalStr(String(st.waterGoalMl)), [st.waterGoalMl]);

  const next = nextWaterReminder(data, now);

  function commitGoal() {
    const n = parseInt(goalStr, 10);
    if (Number.isFinite(n) && n >= 100 && n <= 10000) {
      if (n !== st.waterGoalMl) {
        updateSettings({ waterGoalMl: n });
        toast(`Water goal: ${n} mL`);
      }
    } else {
      setGoalStr(String(st.waterGoalMl));
    }
  }

  async function askPermission() {
    const p = await requestPermission();
    setPerm(p);
  }

  async function exportData() {
    const json = JSON.stringify(data, null, 2);
    const filename = `daily-bloom-backup-${toISODate(Date.now())}.json`;
    // Inside the Claude artifact viewer, plain downloads are blocked; use its downloads capability instead.
    const claude = (window as unknown as { claude?: { use?: (name: string) => Promise<unknown> } }).claude;
    if (claude?.use) {
      try {
        const downloads = (await claude.use('downloads')) as { save: (r: { filename: string; data: string }) => Promise<unknown> } | null;
        if (downloads) {
          try {
            await downloads.save({ filename, data: json });
            toast('Backup saved. Photos are not included.');
          } catch (e) {
            const code = (e as { code?: string })?.code;
            if (code !== 'declined') toast('Could not save the file here. Try Copy instead.');
          }
          return;
        }
      } catch {
        /* fall through to the plain download */
      }
    }
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast('Backup file ready. Photos are not included.');
    } catch {
      toast('Could not create the file here. Try Copy instead.');
    }
  }

  async function copyData() {
    const json = JSON.stringify(data);
    try {
      await navigator.clipboard.writeText(json);
      toast('Copied your data as text');
    } catch {
      toast('Copy is not available here');
    }
  }

  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="card">
        <h3>Home screen</h3>
        <p className="small muted">Choose what shows on Today. Turning an area off hides it but keeps its history.</p>
        <div>
          {AREAS.map((a) => (
            <div className="setting-row" key={a.key}>
              <div>
                <div style={{ fontWeight: 600 }}>{a.label}</div>
                <div className="tiny muted">{a.hint}</div>
              </div>
              <Switch on={st.enabled[a.key]} onChange={(v) => setAreaEnabled(a.key, v)} label={a.label} />
            </div>
          ))}
        </div>
      </div>

      {st.enabled.water ? (
        <div className="card">
          <h3>Water</h3>
          <div className="field">
            <label htmlFor="set-water-goal">Daily goal (mL)</label>
            <input
              id="set-water-goal"
              className="input"
              type="number"
              inputMode="numeric"
              min={100}
              max={10000}
              step={50}
              value={goalStr}
              onChange={(e) => setGoalStr(e.target.value)}
              onBlur={commitGoal}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
            />
          </div>
          <div className="setting-row" style={{ borderBottom: 0 }}>
            <div>
              <div style={{ fontWeight: 600 }}>Water reminders</div>
              <div className="tiny muted">While the app is open</div>
            </div>
            <Switch
              on={st.waterReminder.enabled}
              onChange={(v) => {
                setWaterReminder({ enabled: v });
                if (v && permissionState() === 'default') void askPermission();
              }}
              label="Water reminders"
            />
          </div>
          {st.waterReminder.enabled ? (
            <>
              <div className="field">
                <label htmlFor="set-interval">Every</label>
                <select id="set-interval" className="select" value={st.waterReminder.intervalMin} onChange={(e) => setWaterReminder({ intervalMin: Number(e.target.value) })}>
                  {INTERVALS.map((m) => (
                    <option key={m} value={m}>
                      {m < 60 ? `${m} minutes` : m % 60 === 0 ? `${m / 60} hour${m === 60 ? '' : 's'}` : `${Math.floor(m / 60)} h ${m % 60} min`}
                    </option>
                  ))}
                </select>
              </div>
              <div className="input-row">
                <div className="field">
                  <label htmlFor="set-start">From</label>
                  <input id="set-start" type="time" className="input" value={st.waterReminder.start} onChange={(e) => e.target.value && setWaterReminder({ start: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="set-end">Until</label>
                  <input id="set-end" type="time" className="input" value={st.waterReminder.end} onChange={(e) => e.target.value && setWaterReminder({ end: e.target.value })} />
                </div>
              </div>
              <div className="inset small">
                {next ? (
                  <span>
                    Next reminder: <strong>{relativeDay(toISODate(next.at), today)}</strong> at <strong>{formatTime(next.at)}</strong>
                  </span>
                ) : (
                  <span>No reminder due today. Reminders pause once you reach the day's goal and pick up on the next eligible day.</span>
                )}
              </div>
            </>
          ) : null}
        </div>
      ) : null}

      <div className="card">
        <h3>Notifications</h3>
        <div className="row-between">
          <div>
            <div style={{ fontWeight: 600 }}>Reminder mode</div>
            <div className="tiny muted">While the app is open</div>
          </div>
          <span className="pill pill-berry">In-app</span>
        </div>
        <div className="row-between">
          <div>
            <div style={{ fontWeight: 600 }}>System notifications</div>
            <div className="tiny muted">{permissionLabel(perm)}</div>
          </div>
          {perm === 'granted' ? (
            <span className="pill pill-ok">
              <Bell size={12} /> On
            </span>
          ) : perm === 'default' ? (
            <button className="btn btn-sm btn-secondary" onClick={askPermission}>
              Allow
            </button>
          ) : (
            <span className="pill">
              <BellOff size={12} /> Off
            </span>
          )}
        </div>
        <p className="tiny muted">
          This web version can only schedule reminders while a tab with Daily Bloom is open. When notifications are allowed they appear as system banners; otherwise they show inside the app.
          {!notificationSupport() ? ' This browser does not support notifications.' : ''}
        </p>
      </div>

      <div className="card">
        <h3>Week</h3>
        <div className="field">
          <label htmlFor="set-week-start">First day of the week</label>
          <select id="set-week-start" className="select" value={st.weekStartsOn} onChange={(e) => updateSettings({ weekStartsOn: Number(e.target.value) })}>
            {WEEKDAY_LONG.map((d, i) => (
              <option key={i} value={i}>
                {d}
              </option>
            ))}
          </select>
        </div>
        {st.enabled.workouts ? (
          <div className="row-between">
            <div>
              <div style={{ fontWeight: 600 }}>Default workout goal</div>
              <div className="tiny muted">Used for weeks without their own goal</div>
            </div>
            <Stepper value={st.defaultWorkoutGoal} onChange={(v) => updateSettings({ defaultWorkoutGoal: v })} min={0} max={14} label="default workout goal" />
          </div>
        ) : null}
      </div>

      <CalendarSettings />

      {st.enabled.food ? (
        <div className="card">
          <h3>Food goals</h3>
          <p className="small muted">Optional. Totals on Today only count meals where you added foods or calories.</p>
          <div className="input-row">
            <div className="field">
              <label htmlFor="set-kcal">Calories a day</label>
              <input
                id="set-kcal"
                className="input"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="No goal"
                defaultValue={st.kcalGoal || ''}
                onBlur={(e) => updateSettings({ kcalGoal: parseInt(e.target.value, 10) > 0 ? parseInt(e.target.value, 10) : undefined })}
              />
            </div>
            <div className="field">
              <label htmlFor="set-protein">Protein a day (g)</label>
              <input
                id="set-protein"
                className="input"
                type="number"
                inputMode="numeric"
                min={0}
                placeholder="No goal"
                defaultValue={st.proteinGoal || ''}
                onBlur={(e) => updateSettings({ proteinGoal: parseInt(e.target.value, 10) > 0 ? parseInt(e.target.value, 10) : undefined })}
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="card">
        <h3>Samsung Health</h3>
        <p className="small muted">
          Steps and sleep sync through Health Connect is not available in this web version. Nothing is connected, and no health readings are shown. Automatic sync is planned for a later release.
        </p>
      </div>

      <div className="card">
        <h3>Your data</h3>
        <p className="small muted">
          Everything stays on this device ({storageMode() === 'indexeddb' ? 'browser storage' : storageMode() === 'localstorage' ? 'local storage' : 'this session only'}). Meal photos are stored locally too.
        </p>
        <div className="wrap">
          <button className="btn btn-outline btn-sm" onClick={exportData}>
            <Download size={16} /> Download backup
          </button>
          <button className="btn btn-outline btn-sm" onClick={copyData}>
            <Copy size={16} /> Copy as text
          </button>
          <label className="btn btn-outline btn-sm" htmlFor="restore-file" style={{ cursor: 'pointer' }}>
            <Upload size={16} /> Restore from backup
          </label>
          <input
            id="restore-file"
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              void pickBackup(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </div>
        {restoreError ? (
          <p className="small" style={{ color: 'var(--warn)' }}>
            {restoreError}
          </p>
        ) : null}
        {pendingRestore ? (
          <Confirm
            text={`Replace everything on this device with this backup? It has ${count(pendingRestore.summary.drinks, 'drink')}, ${count(pendingRestore.summary.meals, 'meal')}, ${count(pendingRestore.summary.workouts, 'workout')} and ${count(pendingRestore.summary.habits, 'habit')}. Meal photos are not part of backups.`}
            confirmLabel="Restore"
            onCancel={() => setPendingRestore(null)}
            onConfirm={() => {
              importData(pendingRestore.data);
              setPendingRestore(null);
              toast('Backup restored');
            }}
          />
        ) : null}
        {confirmReset ? (
          <Confirm
            text="Delete every entry, plan, habit and setting on this device? This cannot be undone."
            confirmLabel="Delete everything"
            onCancel={() => setConfirmReset(false)}
            onConfirm={async () => {
              await resetAll();
              toast('All data deleted');
            }}
          />
        ) : (
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmReset(true)}>
            <Trash2 size={16} /> Delete all data
          </button>
        )}
      </div>
      <p className="tiny faint" style={{ textAlign: 'center' }}>
        Daily Bloom · a little pink planner
      </p>
    </Sheet>
  );
}
