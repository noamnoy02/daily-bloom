import { useEffect, useMemo, useState } from 'react';
import { Camera, Trash2, ImageOff } from 'lucide-react';
import { Sheet, Photo, Confirm } from './ui';
import { useStore } from '../lib/store';
import type { MealLabel } from '../lib/types';
import { uid } from '../lib/types';
import { savePhoto, shrinkImage } from '../lib/persist';
import { FoodPicker } from './FoodPicker';
import { mealTotals } from '../lib/food';
import type { FoodItem } from '../lib/types';
import { formatTime, fromDateTimeLocal, toDateTimeLocal, relativeDay, toISODate, formatLongDate } from '../lib/dates';
import { mealDays, mealsForDay } from '../lib/selectors';
import { useToday } from '../lib/hooks';

const LABELS: { v: MealLabel; t: string }[] = [
  { v: 'breakfast', t: 'Breakfast' },
  { v: 'lunch', t: 'Lunch' },
  { v: 'dinner', t: 'Dinner' },
  { v: 'snack', t: 'Snack' },
];

export const labelText = (l?: MealLabel) => LABELS.find((x) => x.v === l)?.t;

export function MealSheet({ mealId, initialAt, onClose }: { mealId?: string; initialAt?: number; onClose: () => void }) {
  const data = useStore((s) => s.data);
  const upsertMeal = useStore((s) => s.upsertMeal);
  const deleteMeal = useStore((s) => s.deleteMeal);
  const toast = useStore((s) => s.toast);
  const existing = mealId ? data.meals.find((m) => m.id === mealId) : undefined;

  const [description, setDescription] = useState(existing?.description || '');
  const [label, setLabel] = useState<MealLabel | undefined>(existing?.label);
  const [atStr, setAtStr] = useState(toDateTimeLocal(existing?.at ?? initialAt ?? Date.now()));
  const [file, setFile] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foods, setFoods] = useState<FoodItem[]>(existing?.foods || []);
  const [kcalStr, setKcalStr] = useState(existing?.manualKcal ? String(existing.manualKcal) : '');
  const totals = mealTotals({ foods, manualKcal: undefined });

  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const canSave = description.trim().length > 0 || foods.length > 0 || !!file || (!!existing?.photoId && !removePhoto);

  async function save() {
    if (!canSave || saving) return;
    setSaving(true);
    setError(null);
    try {
      let photoId = removePhoto ? undefined : existing?.photoId;
      if (file) {
        const blob = await shrinkImage(file);
        photoId = uid();
        await savePhoto(photoId, blob);
      }
      upsertMeal({
        id: existing?.id,
        description: description.trim() || foods.map((f) => f.name).join(', '),
        label,
        at: fromDateTimeLocal(atStr),
        photoId,
        foods: foods.length ? foods : undefined,
        manualKcal: !foods.length && parseInt(kcalStr, 10) > 0 ? parseInt(kcalStr, 10) : undefined,
      });
      toast(existing ? 'Meal updated' : 'Meal logged');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save that meal');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet title={existing ? 'Edit meal' : 'Log a meal'} onClose={onClose}>
      <div className="wrap" role="group" aria-label="Meal type">
        {LABELS.map((l) => (
          <button
            key={l.v}
            type="button"
            className="chip"
            aria-pressed={label === l.v}
            onClick={() => setLabel(label === l.v ? undefined : l.v)}
          >
            {l.t}
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="meal-desc">What did you eat?</label>
        <input
          id="meal-desc"
          className="input"
          placeholder="Oats with berries, a latte…"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          autoFocus={!existing}
        />
      </div>
      <div className="field">
        <label htmlFor="meal-at">When</label>
        <input id="meal-at" type="datetime-local" className="input" value={atStr} onChange={(e) => setAtStr(e.target.value)} />
      </div>
      <div className="field">
        <span className="label row-between">
          <span>Foods and calories (optional)</span>
          {totals ? (
            <span className="tabular" style={{ color: 'var(--plum)' }}>
              {totals.kcal} kcal · {totals.protein} g protein
            </span>
          ) : null}
        </span>
        <FoodPicker value={foods} onChange={setFoods} />
        {!foods.length ? (
          <div className="row" style={{ gap: 8 }}>
            <label htmlFor="meal-kcal" className="small muted" style={{ flex: '0 0 auto' }}>
              Or just calories
            </label>
            <input id="meal-kcal" className="input" style={{ maxWidth: 140 }} type="number" inputMode="numeric" min={0} placeholder="kcal" value={kcalStr} onChange={(e) => setKcalStr(e.target.value)} />
          </div>
        ) : null}
      </div>
      <div className="field">
        <span className="label">Photo (optional)</span>
        {previewUrl ? (
          <img src={previewUrl} className="thumb-lg" alt="Selected meal" />
        ) : existing?.photoId && !removePhoto ? (
          <Photo id={existing.photoId} className="thumb-lg" />
        ) : null}
        <div className="row">
          <label className="btn btn-outline btn-sm" htmlFor="meal-photo" style={{ cursor: 'pointer' }}>
            <Camera size={16} /> {file || (existing?.photoId && !removePhoto) ? 'Change photo' : 'Add photo'}
          </label>
          <input
            id="meal-photo"
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0] || null;
              setFile(f);
              if (f) setRemovePhoto(false);
            }}
          />
          {file || (existing?.photoId && !removePhoto) ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setFile(null);
                setRemovePhoto(true);
              }}
            >
              <ImageOff size={16} /> Remove
            </button>
          ) : null}
        </div>
      </div>
      {error ? <p className="small" style={{ color: 'var(--warn)' }}>{error}</p> : null}
      <div className="sheet-actions">
        <button className="btn btn-primary" disabled={!canSave || saving} onClick={save}>
          {saving ? 'Saving…' : existing ? 'Save changes' : 'Log meal'}
        </button>
      </div>
      {existing ? (
        confirmDelete ? (
          <Confirm
            text="Delete this meal entry?"
            confirmLabel="Delete"
            onCancel={() => setConfirmDelete(false)}
            onConfirm={() => {
              deleteMeal(existing.id);
              toast('Meal deleted');
              onClose();
            }}
          />
        ) : (
          <button className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={16} /> Delete entry
          </button>
        )
      ) : null}
    </Sheet>
  );
}

export function MealRow({ meal, onClick }: { meal: { id: string; at: number; description: string; label?: MealLabel; photoId?: string; foods?: FoodItem[]; manualKcal?: number }; onClick: () => void }) {
  return (
    <button className="entry" onClick={onClick}>
      <span className="entry-time">{formatTime(meal.at)}</span>
      <span className="grow stack-sm" style={{ gap: 2 }}>
        {meal.label ? <span className="tiny eyebrow" style={{ letterSpacing: '0.06em' }}>{labelText(meal.label)}</span> : null}
        <span className={meal.description ? 'ellipsis' : 'faint'}>{meal.description || 'Photo only'}</span>
      </span>
      {mealTotals(meal) ? <span className="small muted tabular">{mealTotals(meal)!.kcal} kcal</span> : null}
      {meal.photoId ? <Photo id={meal.photoId} /> : null}
    </button>
  );
}

export function FoodHistorySheet({ onClose }: { onClose: () => void }) {
  const data = useStore((s) => s.data);
  const openSheet = useStore((s) => s.openSheet);
  const today = useToday();
  const days = mealDays(data);
  return (
    <Sheet title="Food journal" onClose={onClose}>
      {days.length === 0 ? (
        <div className="empty">
          <p>No meals logged yet.</p>
          <button className="btn btn-primary btn-sm" onClick={() => openSheet({ kind: 'meal' })}>
            Log your first meal
          </button>
        </div>
      ) : (
        days.map((day) => (
          <div className="card" key={day}>
            <div className="card-head">
              <h3>{relativeDay(day, today)}</h3>
              <span className="small muted">{formatLongDate(day)}</span>
            </div>
            <div>
              {mealsForDay(data, day).map((m) => (
                <MealRow key={m.id} meal={m} onClick={() => openSheet({ kind: 'meal', mealId: m.id })} />
              ))}
            </div>
          </div>
        ))
      )}
      <button className="btn btn-secondary btn-block" onClick={() => openSheet({ kind: 'meal' })}>
        Log a meal
      </button>
    </Sheet>
  );
}

export { toISODate };
