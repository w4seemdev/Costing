export function need(ok: boolean, path: string, rule: string): asserts ok {
  if (!ok) throw new RangeError(`${path} must be ${rule}`);
}

export function isIsoDate(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}
