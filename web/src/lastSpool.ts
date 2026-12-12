const KEY = 'printlog.lastSpoolId';

/** Spool used in the last saved print on this device, or `null`. */
export function lastSpoolId(): number | null {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function rememberSpool(id: number) {
  try {
    localStorage.setItem(KEY, String(id));
  } catch {}
}
