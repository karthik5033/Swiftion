export const MAX_SEED = 1_000_000
export const DEFAULT_SEED = 7

export function parseSeed(value: unknown): number | null {
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value)
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_SEED
    ? value
    : null
}
