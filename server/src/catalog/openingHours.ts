/**
 * Opening hours are stored as 'HH:MM' strings in the restaurant's local time.
 * Zero-padded 'HH:MM' strings sort the same way as times, so SQL can compare them directly.
 */

/** Current local time as 'HH:MM' in the given IANA time zone (the server itself runs in UTC on Render). */
export function localTime(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
}

/**
 * SQL expression that is 1 when restaurant `r` is open at the time bound to :now (and listed and taking orders).
 * Two cases: a normal day (opens 09:00, closes 22:00) and hours that run past
 * midnight (opens 19:00, closes 03:00), where "open" means after opening OR before closing.
 */
export const IS_OPEN_SQL = `(
  r.listed = 1 AND r.accepting_orders = 1 AND (
    (r.opens_at < r.closes_at AND :now >= r.opens_at AND :now < r.closes_at) OR
    (r.opens_at > r.closes_at AND (:now >= r.opens_at OR :now < r.closes_at))
  )
)`;

