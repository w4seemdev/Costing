// Input guards shared by the engines. They throw RangeError naming the offending path,
// so a bad cell is found from the message alone.

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function fail(path: string, rule: string, value: unknown): never {
  throw new RangeError(`${path} must be a finite number ${rule}, got ${String(value)}`);
}

export function requireNonNegative(value: unknown, path: string): void {
  if (!isFiniteNumber(value) || value < 0) fail(path, '>= 0', value);
}

export function requirePositive(value: unknown, path: string): void {
  if (!isFiniteNumber(value) || value <= 0) fail(path, '> 0', value);
}

/** null (a blank cell) is allowed; anything else must be a finite number >= 0. */
export function optionalNonNegative(value: unknown, path: string): void {
  if (value !== null) requireNonNegative(value, path);
}

/** A fraction in [0, 1), such as a waste percentage. */
export function requireFraction(value: unknown, path: string): void {
  if (!isFiniteNumber(value) || value < 0 || value >= 1) fail(path, 'in [0, 1)', value);
}
