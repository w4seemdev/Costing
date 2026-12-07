export const NO_LOCAL_CATALOG = 204;

export function catalogErrorStatus(error: unknown): number {
  const missing = typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';
  return missing ? NO_LOCAL_CATALOG : 500;
}
