/**
 * Indian Standard Time (IST / Asia/Kolkata) Date & Time Utilities
 *
 * Strictly enforces Asia/Kolkata (UTC+05:30) everywhere in the app:
 * - Date format: DD/MM/YYYY (e.g. 18/12/2026)
 * - Time format: 12-hour hh:mm AM/PM (e.g. 10:15 PM)
 * - Date & Time format: DD/MM/YYYY | hh:mm AM/PM
 * - Midnight resets at 12:00:00 AM IST regardless of device/browser timezone
 */

export const IST_TIMEZONE = 'Asia/Kolkata';
export const IST_OFFSET_MINUTES = 330; // +05:30
export const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;

export interface ISTDateParts {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
  dayOfWeek: number; // 0 = Sun, 1 = Mon ... 6 = Sat
}

const pad2 = (n: number): string => String(Math.floor(Math.abs(n))).padStart(2, '0');

/**
 * Creates a UTC epoch timestamp (ms) representing the given IST wall-clock date/time.
 */
export function istTimestampFromParts(
  year: number,
  monthIndex: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  ms = 0
): number {
  return Date.UTC(year, monthIndex, day, hour, minute, second, ms) - IST_OFFSET_MS;
}

/**
 * Extracts IST (Asia/Kolkata) calendar & clock components from any timestamp, Date, or string.
 */
export function getISTParts(input?: string | number | Date | null): ISTDateParts {
  const ts =
    input !== undefined && input !== null && input !== ''
      ? parseDateToTimestamp(input)
      : Date.now();
  const safeTs = Number.isFinite(ts) ? ts : Date.now();
  const shifted = new Date(safeTs + IST_OFFSET_MS);

  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    dayOfWeek: shifted.getUTCDay(),
  };
}

/**
 * Returns IST start (12:00:00.000 AM IST) and end (11:59:59.999 PM IST) timestamps for an IST calendar day.
 */
export function getISTDayBounds(
  year: number,
  monthIndex: number,
  day: number
): { start: number; end: number } {
  return {
    start: istTimestampFromParts(year, monthIndex, day, 0, 0, 0, 0),
    end: istTimestampFromParts(year, monthIndex, day, 23, 59, 59, 999),
  };
}

/**
 * Returns IST start (1st at 12:00 AM IST) and end (last day at 11:59:59.999 PM IST) for an IST calendar month.
 */
export function getISTMonthBounds(
  year: number,
  monthIndex: number
): { start: number; end: number } {
  const lastDayOfMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return {
    start: istTimestampFromParts(year, monthIndex, 1, 0, 0, 0, 0),
    end: istTimestampFromParts(year, monthIndex, lastDayOfMonth, 23, 59, 59, 999),
  };
}

/**
 * Returns IST start (Jan 1 12:00 AM IST) and end (Dec 31 11:59:59.999 PM IST) for a calendar year.
 */
export function getISTYearBounds(year: number): { start: number; end: number } {
  return {
    start: istTimestampFromParts(year, 0, 1, 0, 0, 0, 0),
    end: istTimestampFromParts(year, 11, 31, 23, 59, 59, 999),
  };
}

/**
 * Robustly parses various saved date formats into an accurate epoch timestamp,
 * treating Indian/bare date strings as IST (Asia/Kolkata) and honoring explicit UTC/offset ISO strings.
 * Supports:
 * - DD/MM/YYYY or DD/MM/YYYY | hh:mm AM/PM
 * - ISO strings with Z or ±HH:MM (e.g. legacy 2026-12-18T16:45:00.000Z)
 * - Bare YYYY-MM-DD (e.g. HTML date inputs)
 * - Legacy MM/DD/YYYY when day > 12
 * - Numeric epoch timestamps or Date objects
 */
export function parseDateToTimestamp(input: string | number | Date | undefined | null): number {
  if (input === undefined || input === null || input === '') return Date.now();
  if (input instanceof Date) {
    const t = input.getTime();
    return Number.isFinite(t) ? t : Date.now();
  }
  if (typeof input === 'number') {
    return Number.isFinite(input) ? input : Date.now();
  }

  const str = String(input).trim();
  if (!str) return Date.now();

  // Numeric string timestamp (e.g. "1766076300000")
  if (/^\d{10,15}$/.test(str)) {
    const num = Number(str);
    if (Number.isFinite(num)) {
      return str.length === 10 ? num * 1000 : num;
    }
  }

  // ISO 8601 with explicit timezone offset or UTC 'Z' (honor exact instant)
  if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) {
    const parsedIso = Date.parse(str);
    if (!isNaN(parsedIso)) return parsedIso;
  }

  // Match DD/MM/YYYY or DD-MM-YYYY (with optional time & AM/PM), interpreted in IST
  const ddmmyyyyMatch = str.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[\s,|T]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM|am|pm))?)?/
  );
  if (ddmmyyyyMatch) {
    let day = parseInt(ddmmyyyyMatch[1], 10);
    let monthNum = parseInt(ddmmyyyyMatch[2], 10);
    const year = parseInt(ddmmyyyyMatch[3], 10);

    // Backward-compatible fallback if a legacy US MM/DD/YYYY string has monthNum > 12
    if (monthNum > 12 && day >= 1 && day <= 12) {
      const tmp = day;
      day = monthNum;
      monthNum = tmp;
    }

    const month = monthNum - 1;
    let hour = ddmmyyyyMatch[4] ? parseInt(ddmmyyyyMatch[4], 10) : 0;
    const minute = ddmmyyyyMatch[5] ? parseInt(ddmmyyyyMatch[5], 10) : 0;
    const second = ddmmyyyyMatch[6] ? parseInt(ddmmyyyyMatch[6], 10) : 0;
    const ampm = ddmmyyyyMatch[7] ? ddmmyyyyMatch[7].toUpperCase() : null;

    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;

    const ts = istTimestampFromParts(year, month, day, hour, minute, second, 0);
    if (Number.isFinite(ts)) return ts;
  }

  // Match bare YYYY-MM-DD or YYYY/MM/DD (without explicit TZ offset), interpreted in IST
  const yyyymmddMatch = str.match(
    /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})(?:[\s,|T]+(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*(AM|PM|am|pm))?)?/
  );
  if (yyyymmddMatch) {
    const year = parseInt(yyyymmddMatch[1], 10);
    const month = parseInt(yyyymmddMatch[2], 10) - 1;
    const day = parseInt(yyyymmddMatch[3], 10);
    let hour = yyyymmddMatch[4] ? parseInt(yyyymmddMatch[4], 10) : 0;
    const minute = yyyymmddMatch[5] ? parseInt(yyyymmddMatch[5], 10) : 0;
    const second = yyyymmddMatch[6] ? parseInt(yyyymmddMatch[6], 10) : 0;
    const ampm = yyyymmddMatch[7] ? yyyymmddMatch[7].toUpperCase() : null;

    if (ampm === 'PM' && hour < 12) hour += 12;
    if (ampm === 'AM' && hour === 12) hour = 0;

    const ts = istTimestampFromParts(year, month, day, hour, minute, second, 0);
    if (Number.isFinite(ts)) return ts;
  }

  const standardParsed = Date.parse(str);
  if (!isNaN(standardParsed)) {
    return standardParsed;
  }

  return Date.now();
}

/**
 * Formats any date into strict Indian Standard Date Format in Asia/Kolkata: DD/MM/YYYY (e.g. 18/12/2026)
 */
export function formatIndianDate(input?: string | number | Date | null): string {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const strictMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (strictMatch) {
      const m = parseInt(strictMatch[2], 10);
      if (m >= 1 && m <= 12) {
        return trimmed;
      }
    }
  }

  const parts = getISTParts(input);
  return `${pad2(parts.day)}/${pad2(parts.month + 1)}/${parts.year}`;
}

/**
 * Formats any time into strict 12-hour Indian Standard Time Format in Asia/Kolkata: hh:mm AM/PM (e.g. 10:15 PM)
 */
export function formatIndianTime(input?: string | number | Date | null): string {
  const parts = getISTParts(input);
  const ampm = parts.hour >= 12 ? 'PM' : 'AM';
  let hours12 = parts.hour % 12;
  hours12 = hours12 ? hours12 : 12;
  return `${pad2(hours12)}:${pad2(parts.minute)} ${ampm}`;
}

/**
 * Formats any date/time into Indian Standard Format in Asia/Kolkata: DD/MM/YYYY | hh:mm AM/PM
 * Example: 18/12/2026 | 10:15 PM
 */
export function formatIndianDateTime(input?: string | number | Date | null): string {
  const parts = getISTParts(input);
  const datePart = `${pad2(parts.day)}/${pad2(parts.month + 1)}/${parts.year}`;
  const ampm = parts.hour >= 12 ? 'PM' : 'AM';
  let hours12 = parts.hour % 12;
  hours12 = hours12 ? hours12 : 12;
  const timePart = `${pad2(hours12)}:${pad2(parts.minute)} ${ampm}`;

  return `${datePart} | ${timePart}`;
}

/**
 * Returns today's date in Asia/Kolkata formatted as YYYY-MM-DD (for HTML <input type="date">).
 */
export function getTodayISTInputDate(): string {
  const parts = getISTParts();
  return `${parts.year}-${pad2(parts.month + 1)}-${pad2(parts.day)}`;
}

/**
 * Returns today's IST date in DD/MM/YYYY
 */
export function getTodayIndianDate(): string {
  return formatIndianDate(Date.now());
}

/**
 * Returns date N days from now in Asia/Kolkata formatted as DD/MM/YYYY
 */
export function getFutureIndianDate(daysToAdd: number): string {
  const futureTs = Date.now() + daysToAdd * 24 * 60 * 60 * 1000;
  return formatIndianDate(futureTs);
}

/**
 * Calculates calendar days remaining until expiryDateStr strictly using IST (Asia/Kolkata) midnight.
 */
export function calculateDaysRemainingIST(expiryDateStr: string): number {
  try {
    const todayParts = getISTParts();
    const todayStart = istTimestampFromParts(todayParts.year, todayParts.month, todayParts.day);
    const expParts = getISTParts(expiryDateStr);
    const expStart = istTimestampFromParts(expParts.year, expParts.month, expParts.day);
    return Math.ceil((expStart - todayStart) / (1000 * 60 * 60 * 24));
  } catch {
    return 0;
  }
}

export const AVAILABLE_YEARS = [2026, 2027, 2028, 2029, 2030, 2031, 2032, 2033, 2034, 2035, 2036];
export const DEFAULT_SELECTED_YEAR = 2026;

/**
 * Calculates start and end timestamps strictly in Asia/Kolkata (IST) for the 4 standard timeframes:
 * 1. Today's Sales: Strictly from TODAY 12:00 AM IST to 11:59:59.999 PM IST
 * 2. Weekly Sales: From Monday 12:00 AM IST of current IST week to Sunday 11:59:59.999 PM IST
 * 3. Monthly Sales: Strictly from 1st day of current IST month 12:00 AM IST to end of month IST
 * 4. Yearly Sales: Strictly from Jan 1st 12:00 AM IST of selected calendar year (2026-2036) to Dec 31st 11:59:59.999 PM IST
 */
export function getTimeframeBounds(
  timeframe: 'daily' | 'weekly' | 'monthly' | 'yearly',
  refDate: string | number | Date = Date.now(),
  selectedYear?: number
): { start: number; end: number } {
  const ist = getISTParts(refDate);

  if (timeframe === 'daily') {
    const bounds = getISTDayBounds(ist.year, ist.month, ist.day);
    return { start: bounds.start, end: Math.max(bounds.end, Date.now()) };
  }

  if (timeframe === 'weekly') {
    const diffToMonday = ist.dayOfWeek === 0 ? 6 : ist.dayOfWeek - 1;
    const mondayStart = istTimestampFromParts(ist.year, ist.month, ist.day - diffToMonday, 0, 0, 0, 0);
    const sundayEnd = mondayStart + 7 * 24 * 60 * 60 * 1000 - 1;
    return { start: mondayStart, end: Math.max(sundayEnd, Date.now()) };
  }

  if (timeframe === 'monthly') {
    const bounds = getISTMonthBounds(ist.year, ist.month);
    return { start: bounds.start, end: Math.max(bounds.end, Date.now()) };
  }

  const targetYear = selectedYear ?? ist.year;
  return getISTYearBounds(targetYear);
}
