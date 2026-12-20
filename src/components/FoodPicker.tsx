import { useEffect, useRef, useState } from 'react';
import { Search, X, ScanBarcode, Loader2 } from 'lucide-react';
import type { FoodItem } from '../lib/types';
import {
  barcodeScanSupported,
  itemFrom,
  lookupBarcode,
  readBarcodeFromImage,
  searchCommon,
  searchOpenFoodFacts,
  type FoodHit,
} from '../lib/food';

function hitLine(h: FoodHit) {
  return `${h.kcal100} kcal · ${Math.round(h.protein100)} g protein per 100 g`;
}

/** Search foods and attach them, with grams, to a meal. */
export function FoodPicker({ value, onChange }: { value: FoodItem[]; onChange: (items: FoodItem[]) => void }) {
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState<FoodHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<FoodHit | null>(null);
  const [grams, setGrams] = useState('100');
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const isBarcode = /^\d{8,14}$/.test(q.trim());
  const common = isBarcode ? [] : searchCommon(q);

  async function runSearch() {
    const term = q.trim();
    if (!term) return;
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setBusy(true);
    setError(null);
    try {
      if (isBarcode) {
        const hit = await lookupBarcode(term, ctrl.signal);
        if (hit) choose(hit);
        else setError('No product found for that barcode. Try searching by name.');
        setRemote(hit ? [hit] : []);
      } else {
        const hits = await searchOpenFoodFacts(term, ctrl.signal);
        setRemote(hits);
        if (!hits.length) setError('No products found. Try a shorter name.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError('Food search needs an internet connection. You can still type calories by hand.');
    } finally {
      setBusy(false);
    }
  }

  function choose(h: FoodHit) {
    setPicked(h);
    setGrams(String(h.portionGrams || 100));
  }

  function add() {
    if (!picked) return;
    const g = parseFloat(grams);
    if (!Number.isFinite(g) || g <= 0) return;
    onChange([...value, itemFrom(picked, g)]);
    setPicked(null);
    setQ('');
    setRemote(null);
    setError(null);
  }

  async function scan(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      const code = await readBarcodeFromImage(file);
      if (!code) {
        setError("Couldn't read a barcode in that photo. Try again closer, or type the numbers.");
        return;
      }
      setQ(code);
      setBusy(true);
      const hit = await lookupBarcode(code);
      setBusy(false);
      if (hit) choose(hit);
      else setError('No product found for that barcode.');
    } catch {
      setBusy(false);
      setError("Couldn't read that photo.");
    }
  }

  return (
    <div className="stack-sm">
      {value.length ? (
        <div className="inset" style={{ padding: '4px 12px' }}>
          {value.map((f, i) => (
            <div className="row-between food-item" key={i}>
              <span className="grow ellipsis small">
                {f.name}
                {f.brand ? <span className="muted"> · {f.brand}</span> : null}
              </span>
              <span className="small muted tabular">
                {f.grams} g · {f.kcal} kcal
              </span>
              <button type="button" className="icon-btn icon-btn-plain" style={{ width: 32, height: 32 }} aria-label={`Remove ${f.name}`} onClick={() => onChange(value.filter((_, j) => j !== i))}>
                <X size={16} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {picked ? (
        <div className="inset stack-sm">
          <div className="row-between">
            <strong className="grow ellipsis">{picked.name}</strong>
            <button type="button" className="link-btn" onClick={() => setPicked(null)}>
              Change
            </button>
          </div>
          <span className="tiny muted">
            {picked.brand ? `${picked.brand} · ` : ''}
            {hitLine(picked)}
            {picked.source === 'common' ? ' · approximate' : ' · Open Food Facts'}
          </span>
          <div className="row">
            <div className="field grow">
              <label htmlFor="food-grams">Amount (g or mL)</label>
              <input id="food-grams" className="input" type="number" inputMode="decimal" min={1} value={grams} onChange={(e) => setGrams(e.target.value)} />
            </div>
            <div className="stack-sm" style={{ alignSelf: 'flex-end', paddingBottom: 6, minWidth: 90 }}>
              <span className="tiny muted">Calories</span>
              <strong className="tabular">{Math.round(((parseFloat(grams) || 0) * picked.kcal100) / 100)} kcal</strong>
            </div>
          </div>
          <div className="wrap">
            {picked.portionGrams ? (
              <button type="button" className="chip chip-sm" onClick={() => setGrams(String(picked.portionGrams))}>
                {picked.portionLabel || 'Portion'} ({picked.portionGrams} g)
              </button>
            ) : null}
            {[50, 100, 150, 200].map((g) => (
              <button key={g} type="button" className="chip chip-sm" aria-pressed={grams === String(g)} onClick={() => setGrams(String(g))}>
                {g} g
              </button>
            ))}
          </div>
          <button type="button" className="btn btn-secondary" onClick={add}>
            Add to meal
          </button>
        </div>
      ) : (
        <>
          <div className="input-row" style={{ alignItems: 'center' }}>
            <input
              id="food-search"
              className="input"
              placeholder="Search a food or type a barcode"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setRemote(null);
                setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void runSearch();
                }
              }}
              autoComplete="off"
            />
            <button type="button" className="btn btn-outline" style={{ flex: '0 0 auto' }} onClick={() => void runSearch()} disabled={!q.trim() || busy} aria-label="Search foods">
              {busy ? <Loader2 size={18} className="spin" /> : <Search size={18} />}
            </button>
            {barcodeScanSupported() ? (
              <>
                <label className="btn btn-outline" style={{ flex: '0 0 auto', cursor: 'pointer' }} htmlFor="food-scan" aria-label="Scan a barcode">
                  <ScanBarcode size={18} />
                </label>
                <input id="food-scan" type="file" accept="image/*" capture="environment" hidden onChange={(e) => void scan(e.target.files?.[0])} />
              </>
            ) : null}
          </div>
          {common.length || remote?.length ? (
            <div className="food-results">
              {common.map((h) => (
                <button type="button" key={h.key} className="entry" onClick={() => choose(h)}>
                  <span className="grow stack-sm" style={{ gap: 0 }}>
                    <span className="ellipsis">{h.name}</span>
                    <span className="tiny muted">{hitLine(h)}</span>
                  </span>
                  <span className="pill">Common</span>
                </button>
              ))}
              {(remote || []).map((h) => (
                <button type="button" key={h.key} className="entry" onClick={() => choose(h)}>
                  <span className="grow stack-sm" style={{ gap: 0, minWidth: 0 }}>
                    <span className="ellipsis">
                      {h.name}
                      {h.brand ? <span className="muted"> · {h.brand}</span> : null}
                    </span>
                    <span className="tiny muted">{hitLine(h)}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
          {q.trim() && !remote && !busy && !isBarcode ? (
            <span className="tiny muted">Press search to look up packaged foods in Open Food Facts.</span>
          ) : null}
        </>
      )}
      {error ? (
        <span className="small" style={{ color: 'var(--warn)' }}>
          {error}
        </span>
      ) : null}
    </div>
  );
}
