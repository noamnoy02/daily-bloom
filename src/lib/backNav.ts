/**
 * Lets the phone's back button / back gesture close the top sheet instead of leaving the app.
 * Each open sheet adds one browser history entry; closing a sheet from the UI removes it again.
 */
let depth = 0; // history entries we pushed and still own
let ignorePops = 0; // popstate events caused by our own history.go()

export function pushSheetEntry(): void {
  try {
    history.pushState({ dailyBloomSheet: true }, '');
    depth++;
  } catch {
    /* history unavailable (sandboxed frame): sheets still close via their buttons */
  }
}

export function popSheetEntries(n: number): void {
  const count = Math.min(n, depth);
  if (count <= 0) return;
  depth -= count;
  ignorePops++;
  try {
    history.go(-count);
  } catch {
    ignorePops--;
  }
}

/** Calls `closeTop` when the user presses back while a sheet is open. Returns an unsubscribe. */
export function onBackPressed(closeTop: () => void): () => void {
  const handler = () => {
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    if (depth > 0) {
      depth--;
      closeTop();
    }
  };
  window.addEventListener('popstate', handler);
  return () => window.removeEventListener('popstate', handler);
}
