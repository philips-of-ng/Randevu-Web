/**
 * Birthdays are shown and typed as MM/DD/YYYY and stored by the API as YYYY-MM-DD.
 */

export const MIN_BIRTH_YEAR = 1900;
/** Youngest age we accept for an account. */
export const MIN_AGE = 13;

export interface BirthdayParts {
  month: string;
  day: string;
  year: string;
}

/** Splits a stored "YYYY-MM-DD" (or an ISO timestamp) into its parts. */
export function parseStoredBirthday(value?: string | null): BirthdayParts | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!m) return null;
  return { year: m[1], month: m[2], day: m[3] };
}

/** "07/04/1996", or "" when there is no usable date. */
export function formatBirthday(value?: string | null): string {
  const p = parseStoredBirthday(value);
  return p ? `${p.month}/${p.day}/${p.year}` : "";
}

/**
 * Checks a typed birthday. Returns an error message, or null and the stored form.
 */
export function validateBirthday(parts: BirthdayParts, now = new Date()): { error: string } | { value: string } {
  const { month, day, year } = parts;
  if (!month || !day || !year || year.length !== 4) return { error: "Enter your full date of birth as MM/DD/YYYY." };

  const m = Number(month);
  const d = Number(day);
  const y = Number(year);
  if (!Number.isInteger(m) || m < 1 || m > 12) return { error: "The month must be between 01 and 12." };
  if (!Number.isInteger(y) || y < MIN_BIRTH_YEAR) return { error: `Enter a year from ${MIN_BIRTH_YEAR} onwards.` };

  const daysInMonth = new Date(y, m, 0).getDate();
  if (!Number.isInteger(d) || d < 1 || d > daysInMonth) {
    return { error: `That month has ${daysInMonth} days. Check the day.` };
  }

  const date = new Date(y, m - 1, d);
  if (date.getTime() > now.getTime()) return { error: "Your birthday can't be in the future." };

  const cutoff = new Date(now.getFullYear() - MIN_AGE, now.getMonth(), now.getDate());
  if (date.getTime() > cutoff.getTime()) return { error: `You need to be at least ${MIN_AGE} to use Randévu.` };

  return { value: `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}` };
}
