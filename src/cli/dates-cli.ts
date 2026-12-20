import { runOmniJSJson } from "../omnifocus/executor.js";

/**
 * What a date is for, which picks the time of day for input that has none.
 * - "due", "defer", "planned": the default OmniFocus uses for that field.
 * - "before", "after": end and start of the day, for search bounds.
 * - "completion": noon, or the current time if the day is today.
 * - "at": a notification time. A day alone means the end of that day, and an
 *   offset keeps the current clock time.
 */
export type DateField = "due" | "defer" | "planned" | "before" | "after" | "completion" | "at";

/** A time of day as [hours, minutes, seconds] or [hours, minutes, seconds, ms]. */
export type ClockTime = readonly [number, number, number, number?];

export interface DefaultTimes {
  due: ClockTime;
  defer: ClockTime;
  planned: ClockTime;
}

/** OmniFocus's own defaults, used when the user's settings cannot be read. */
export const FACTORY_DEFAULT_TIMES: DefaultTimes = {
  due: [17, 0, 0],
  defer: [0, 0, 0],
  planned: [9, 0, 0],
};

// Fields with no OmniFocus setting behind them.
const FIXED_DEFAULT_TIMES: Partial<Record<DateField, ClockTime>> = {
  after: [0, 0, 0, 0],
  before: [23, 59, 59, 999],
  completion: [12, 0, 0, 0],
  at: [23, 59, 59, 999],
};

const UNSPECIFIED_DEFAULT_TIME: ClockTime = [17, 0, 0];

// Indexed as Date.getDay() numbers them.
const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

const DEFAULT_TIMES_SCRIPT =
  "JSON.stringify({" +
  " due: String(settings.objectForKey('DefaultDueTime'))," +
  " defer: String(settings.objectForKey('DefaultStartTime'))," +
  " planned: String(settings.objectForKey('DefaultPlannedTime'))" +
  "})";

/**
 * Parses a "HH:MM" or "HH:MM:SS" clock string, or returns null.
 */
export function parseClockTime(value: unknown): ClockTime | null {
  const match = String(value).match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  const clock: ClockTime = [Number(match[1]), Number(match[2]), Number(match[3] || 0)];
  if (clock[0] > 23 || clock[1] > 59 || clock[2] > 59) return null;
  return clock;
}

function isSettingField(field: DateField | undefined): field is keyof DefaultTimes {
  return field === "due" || field === "defer" || field === "planned";
}

function sameLocalDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** A local calendar day, or null if it does not exist (30 February). */
function localDay(year: number, month: number, day: number): Date | null {
  const date = new Date(0);
  // setFullYear avoids the Date constructor's 1900 offset for years 0-99.
  date.setFullYear(year, month, day);
  date.setHours(0, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
  return date;
}

/**
 * Parses a date as typed on the command line. Accepts "today", "tomorrow",
 * "yesterday", "next week", a weekday ("friday", "fri", "next friday"), an
 * offset ("+3d", "-2w", "+1m", "-1y"), "YYYY-MM-DD", and a timestamp
 * "YYYY-MM-DDTHH:MM[:SS]" with an optional "Z" or "+HH:MM" offset. Any other
 * form returns null: handing the rest to `new Date()` stored "10/1/2026" at
 * midnight whatever the field, and read "Oct 1" as the year 2001.
 */
export function parseDateInput(
  input: string,
  field: DateField | undefined,
  context: { now: Date; defaultTimes: DefaultTimes }
): Date | null {
  if (!input) return null;

  const { now, defaultTimes } = context;
  const text = input.toLowerCase().trim();

  const atDefaultTime = (date: Date): Date => {
    // Any fixed time on today's date could still be ahead of the clock, and
    // a task cannot have been completed later than now.
    if (field === "completion" && sameLocalDay(date, now)) return new Date(now);
    const time = isSettingField(field)
      ? defaultTimes[field]
      : (field && FIXED_DEFAULT_TIMES[field]) || UNSPECIFIED_DEFAULT_TIME;
    date.setHours(time[0], time[1], time[2], time[3] || 0);
    return date;
  };

  const daysFromToday = (days: number): Date => {
    const date = new Date(now);
    date.setDate(date.getDate() + days);
    return atDefaultTime(date);
  };

  if (text === "today") return daysFromToday(0);
  if (text === "tomorrow") return daysFromToday(1);
  if (text === "yesterday") return daysFromToday(-1);
  if (text === "next week") return daysFromToday(7);

  // The first such day after today, so "friday" said on a Friday is a week
  // away. "next friday" is read the same way. English also uses it for the
  // Friday of the following week, and of the two readings this one errs
  // early: a date a week too soon gets noticed, one a week too late does not.
  const weekdayMatch = text.match(/^(?:next\s+)?([a-z]+)$/);
  if (weekdayMatch) {
    const weekday = WEEKDAY_NAMES.findIndex(
      (name) => weekdayMatch[1] === name || weekdayMatch[1] === name.slice(0, 3)
    );
    if (weekday === -1) return null;
    return daysFromToday(((weekday - now.getDay() + 7) % 7) || 7);
  }

  const offsetMatch = text.match(/^([+-])(\d+)([dwmy])$/);
  if (offsetMatch) {
    const amount = parseInt(offsetMatch[2], 10) * (offsetMatch[1] === "-" ? -1 : 1);
    const date = new Date(now);
    switch (offsetMatch[3]) {
      case "d": date.setDate(date.getDate() + amount); break;
      case "w": date.setDate(date.getDate() + amount * 7); break;
      case "m": date.setMonth(date.getMonth() + amount); break;
      case "y": date.setFullYear(date.getFullYear() + amount); break;
    }
    // A notification "in two days" fires at this time of day, not at a default.
    return field === "at" ? date : atDefaultTime(date);
  }

  // A date alone is a local calendar day. `new Date("YYYY-MM-DD")` means UTC
  // midnight instead, which is the previous day west of UTC.
  const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const date = localDay(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    return date && atDefaultTime(date);
  }

  // Built from its parts so that an impossible date or time is rejected, not
  // rolled over into the next day or month.
  const stamp = text.match(
    /^(\d{4})-(\d{2})-(\d{2})[t ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(z|[+-]\d{2}:?\d{2})?$/
  );
  if (!stamp) return null;

  const year = Number(stamp[1]);
  const month = Number(stamp[2]) - 1;
  const day = Number(stamp[3]);
  const hours = Number(stamp[4]);
  const minutes = Number(stamp[5]);
  const seconds = Number(stamp[6] || 0);
  const millis = Number(((stamp[7] || "") + "000").slice(0, 3));
  if (hours > 23 || minutes > 59 || seconds > 59) return null;

  if (!stamp[8]) {
    const date = localDay(year, month, day);
    if (!date) return null;
    date.setHours(hours, minutes, seconds, millis);
    return date;
  }

  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  date.setUTCHours(hours, minutes, seconds, millis);
  if (stamp[8] !== "z") {
    const offset = stamp[8].match(/^([+-])(\d{2}):?(\d{2})$/)!;
    const offsetHours = Number(offset[2]);
    const offsetMinutes = Number(offset[3]);
    if (offsetHours > 23 || offsetMinutes > 59) return null;
    const sign = offset[1] === "-" ? -1 : 1;
    date.setTime(date.getTime() - sign * (offsetHours * 60 + offsetMinutes) * 60000);
  }
  return date;
}

let defaultTimesRead: Promise<DefaultTimes> | null = null;

/**
 * The user's default due, defer and planned times, read from OmniFocus
 * settings once per process. A setting that cannot be read, or is not a clock
 * time, takes its factory value.
 */
function readDefaultTimes(): Promise<DefaultTimes> {
  defaultTimesRead ??= runOmniJSJson<Record<string, unknown>>(DEFAULT_TIMES_SCRIPT)
    .catch((): Record<string, unknown> => ({}))
    .then((settings) => ({
      due: parseClockTime(settings?.due) ?? FACTORY_DEFAULT_TIMES.due,
      defer: parseClockTime(settings?.defer) ?? FACTORY_DEFAULT_TIMES.defer,
      planned: parseClockTime(settings?.planned) ?? FACTORY_DEFAULT_TIMES.planned,
    }));
  return defaultTimesRead;
}

/**
 * Resolves a date flag to an ISO string. An unparseable date is a usage
 * error, so a mistyped date cannot report success while leaving a field unset
 * or a search filter unapplied. `label` names the flag in the message when
 * the field alone would not ("due-before" rather than "before").
 */
export async function parseCliDate(input: string, field?: DateField, label?: string): Promise<string> {
  const now = new Date();
  let date = parseDateInput(input, field, { now, defaultTimes: FACTORY_DEFAULT_TIMES });
  if (!date) {
    const err = new Error(
      `Invalid ${label || field || "date"} date: ${input}. Expected today, tomorrow, yesterday, ` +
        "next week, a weekday such as friday, an offset such as +3d or -2w, YYYY-MM-DD, " +
        "or YYYY-MM-DDTHH:MM."
    );
    err.name = "UsageError";
    throw err;
  }

  // Only a date typed without a time takes the field's default, so only that
  // case needs the settings.
  if (isSettingField(field) && !/\d:\d{2}/.test(input)) {
    date = parseDateInput(input, field, { now, defaultTimes: await readDefaultTimes() })!;
  }
  return date.toISOString();
}

/**
 * Checks a relative adjustment such as "+3d" or "-1w" and returns it as
 * typed. Checked here so that a malformed one is an error before anything
 * runs, a dry run included.
 */
export function parseCliOffset(input: string, flag: string): string {
  if (!/^[+-]\d+[dwmy]$/.test(input)) {
    const err = new Error(
      `Invalid --${flag} offset: ${input}. Expected a sign, a number and d, w, m or y, such as +3d or -1w.`
    );
    err.name = "UsageError";
    throw err;
  }
  return input;
}

export function parseCsv(input: string): string[] {
  return input.split(",").map(s => s.trim()).filter(Boolean);
}
