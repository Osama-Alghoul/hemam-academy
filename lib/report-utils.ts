/**
 * The BE's newer report services (app/Services/Reports/*.php) sometimes omit
 * a numeric field entirely rather than sending 0 — String(undefined) then
 * renders the literal text "undefined" in a stat card or table. Wrap any
 * report-derived number in this before displaying it.
 */
export function n(value: number | null | undefined): number {
  return value ?? 0;
}
