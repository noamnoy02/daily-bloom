import { useEffect, useState, type ReactNode } from 'react';
import { X, Check, Minus, Plus, ChevronLeft } from 'lucide-react';
import { useStore } from '../lib/store';
import { loadPhoto } from '../lib/persist';

export function Sheet({
  title,
  children,
  onClose,
  back,
  right,
}: {
  title: ReactNode;
  children: ReactNode;
  onClose: () => void;
  back?: boolean;
  right?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="sheet-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet" role="dialog" aria-modal="true">
        <div className="sheet-handle" />
        <div className="sheet-head">
          <div className="row grow">
            {back ? (
              <button className="icon-btn icon-btn-plain" onClick={onClose} aria-label="Back">
                <ChevronLeft size={22} />
              </button>
            ) : null}
            <h2 className="grow">{title}</h2>
          </div>
          {right}
          {!back ? (
            <button className="icon-btn icon-btn-plain" onClick={onClose} aria-label="Close">
              <X size={22} />
            </button>
          ) : null}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className="switch"
      onClick={() => onChange(!on)}
    />
  );
}

export function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: () => void; label: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className="checkbox"
      onClick={onChange}
    >
      {checked ? <Check size={18} strokeWidth={3} /> : null}
    </button>
  );
}

export function Stepper({
  value,
  onChange,
  min = 0,
  max = 99,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  return (
    <div className="stepper" aria-label={label}>
      <button type="button" aria-label={`Decrease ${label}`} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus size={16} />
      </button>
      <span className="tabular">{value}</span>
      <button type="button" aria-label={`Increase ${label}`} onClick={() => onChange(Math.min(max, value + 1))}>
        <Plus size={16} />
      </button>
    </div>
  );
}

export function Bar({ value, max, variant }: { value: number; max: number; variant?: 'rose' | 'water' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div className={`bar ${variant ? 'bar-' + variant : ''}`} role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <span style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Dots({ done, total }: { done: number; total: number }) {
  const n = Math.min(14, Math.max(total, done));
  return (
    <div className="dots" aria-hidden="true">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={`dot ${i < done ? 'on' : ''}`} />
      ))}
    </div>
  );
}

export function Toasts() {
  const toasts = useStore((s) => s.toasts);
  const dismiss = useStore((s) => s.dismissToast);
  if (!toasts.length) return null;
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div className="toast" key={t.id}>
          <span>{t.text}</span>
          {t.actionLabel ? (
            <button
              onClick={() => {
                t.onAction?.();
                dismiss(t.id);
              }}
            >
              {t.actionLabel}
            </button>
          ) : (
            <button onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <X size={16} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** Loads a stored photo and renders it as a thumbnail. */
export function Photo({ id, className, alt }: { id: string; className?: string; alt?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let objectUrl: string | null = null;
    let cancelled = false;
    setMissing(false);
    loadPhoto(id).then((blob) => {
      if (cancelled) return;
      if (!blob) {
        setMissing(true);
        return;
      }
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);
  if (missing) return null;
  if (!url) return <div className={className || 'thumb'} aria-hidden="true" />;
  return <img src={url} className={className || 'thumb'} alt={alt || 'Meal photo'} />;
}

export function Confirm({
  text,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  text: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="inset stack">
      <p>{text}</p>
      <div className="row">
        <button className="btn btn-sm btn-outline" onClick={onCancel}>
          Keep it
        </button>
        <button className="btn btn-sm btn-primary" onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </div>
  );
}
