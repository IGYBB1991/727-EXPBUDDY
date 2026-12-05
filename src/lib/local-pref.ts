// Small per-device conveniences (like the last payment method used). Storage
// can be unavailable in private browsing, so failures are ignored.
export function readPref(key: string): string | null {
  try {
    return window.localStorage.getItem(`expbuddy:${key}`);
  } catch {
    return null;
  }
}

export function writePref(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(`expbuddy:${key}`);
    else window.localStorage.setItem(`expbuddy:${key}`, value);
  } catch {
    // ignore
  }
}
