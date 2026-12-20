export type PermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function notificationSupport(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function permissionState(): PermissionState {
  if (!notificationSupport()) return 'unsupported';
  try {
    return Notification.permission as PermissionState;
  } catch {
    return 'unsupported';
  }
}

export async function requestPermission(): Promise<PermissionState> {
  if (!notificationSupport()) return 'unsupported';
  try {
    const r = await Notification.requestPermission();
    return r as PermissionState;
  } catch {
    return permissionState();
  }
}

/** Show a system notification if allowed. Returns true if a system notification was shown. */
export function showSystemNotification(title: string, body: string, tag: string): boolean {
  if (permissionState() !== 'granted') return false;
  try {
    const n = new Notification(title, { body, tag, icon: undefined });
    n.onclick = () => {
      try {
        window.focus();
      } catch {
        /* ignore */
      }
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}
