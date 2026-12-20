import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../../../src/omnifocus/executor.js", () => ({
  runOmniJSJson: vi.fn(),
}));

import { runOmniJSJson } from "../../../src/omnifocus/executor.js";
import {
  FACTORY_DEFAULT_TIMES,
  parseCliOffset,
  parseClockTime,
  parseDateInput,
  type DateField,
} from "../../../src/cli/dates-cli.js";

// Wednesday 16 December 2026, 10:30:15 local time.
const NOW = new Date(2026, 11, 16, 10, 30, 15, 0);
const ctx = { now: NOW, defaultTimes: FACTORY_DEFAULT_TIMES };

function local(y: number, mo: number, d: number, h = 0, mi = 0, s = 0, ms = 0): number {
  return new Date(y, mo - 1, d, h, mi, s, ms).getTime();
}

function parse(input: string, field?: DateField, context = ctx): number | null {
  const date = parseDateInput(input, field, context);
  return date ? date.getTime() : null;
}

describe("parseClockTime", () => {
  it("reads HH:MM:SS", () => {
    expect(parseClockTime("07:00:00")).toEqual([7, 0, 0]);
  });

  it("reads HH:MM", () => {
    expect(parseClockTime("09:00")).toEqual([9, 0, 0]);
  });

  it("returns null for a value that is not a clock time", () => {
    expect(parseClockTime("null")).toBeNull();
    expect(parseClockTime(undefined)).toBeNull();
    expect(parseClockTime("25:00")).toBeNull();
    expect(parseClockTime("10:61")).toBeNull();
  });
});

describe("parseCliOffset", () => {
  it.each(["+3d", "-1w", "+2m", "-1y"])("returns %j unchanged", (offset) => {
    expect(parseCliOffset(offset, "due-by")).toBe(offset);
  });

  it.each(["3d", "+3", "tomorrow", "+3days", ""])("rejects %j as a usage error naming the flag", (offset) => {
    let failure: any;
    try {
      parseCliOffset(offset, "due-by");
    } catch (e) {
      failure = e;
    }
    expect(failure?.name).toBe("UsageError");
    expect(failure?.message).toBe(`Invalid --due-by offset: ${offset}. Expected a sign, a number and d, w, m or y, such as +3d or -1w.`);
  });
});

describe("parseDateInput: field default times", () => {
  it("gives a bare due date the due default time", () => {
    expect(parse("today", "due")).toBe(local(2026, 12, 16, 17));
  });

  it("gives a bare defer date the defer default time", () => {
    expect(parse("today", "defer")).toBe(local(2026, 12, 16, 0));
  });

  it("gives a bare planned date the planned default time", () => {
    expect(parse("today", "planned")).toBe(local(2026, 12, 16, 9));
  });

  it("uses the configured times in place of the factory ones", () => {
    const configured = {
      now: NOW,
      defaultTimes: { due: [7, 0, 0], defer: [7, 0, 0], planned: [9, 30, 0] } as typeof FACTORY_DEFAULT_TIMES,
    };
    expect(parse("tomorrow", "due", configured)).toBe(local(2026, 12, 17, 7));
    expect(parse("tomorrow", "defer", configured)).toBe(local(2026, 12, 17, 7));
    expect(parse("tomorrow", "planned", configured)).toBe(local(2026, 12, 17, 9, 30));
  });

  it("uses 5 p.m. when no field is given", () => {
    expect(parse("today")).toBe(local(2026, 12, 16, 17));
  });
});

describe("parseDateInput: keywords and offsets", () => {
  it("reads tomorrow and yesterday", () => {
    expect(parse("tomorrow", "due")).toBe(local(2026, 12, 17, 17));
    expect(parse("yesterday", "due")).toBe(local(2026, 12, 15, 17));
  });

  it("reads next week as seven days from today", () => {
    expect(parse("next week", "due")).toBe(local(2026, 12, 23, 17));
  });

  it("reads day, week, month and year offsets in both directions", () => {
    expect(parse("+3d", "due")).toBe(local(2026, 12, 19, 17));
    expect(parse("-2w", "due")).toBe(local(2026, 12, 2, 17));
    expect(parse("+1m", "due")).toBe(local(2027, 1, 16, 17));
    expect(parse("-1y", "due")).toBe(local(2025, 12, 16, 17));
  });

  it("ignores case and surrounding spaces", () => {
    expect(parse("  Tomorrow ", "due")).toBe(local(2026, 12, 17, 17));
  });
});

describe("parseDateInput: weekday names", () => {
  it("reads a weekday as the first such day after today", () => {
    expect(parse("friday", "due")).toBe(local(2026, 12, 18, 17));
    expect(parse("monday", "due")).toBe(local(2026, 12, 21, 17));
  });

  it("reads three-letter weekday names", () => {
    expect(parse("fri", "due")).toBe(local(2026, 12, 18, 17));
  });

  it("reads 'next friday' the same as 'friday'", () => {
    expect(parse("next friday", "due")).toBe(local(2026, 12, 18, 17));
  });

  it("reads today's own weekday as a week away", () => {
    expect(parse("wednesday", "due")).toBe(local(2026, 12, 23, 17));
  });

  it("applies the field's default time to a weekday", () => {
    expect(parse("friday", "defer")).toBe(local(2026, 12, 18, 0));
  });

  it("crosses a clock change by calendar day", () => {
    const saved = process.env.TZ;
    process.env.TZ = "America/Los_Angeles";
    try {
      // Saturday 31 October 2026; clocks go back on Sunday 1 November.
      const saturday = new Date(2026, 9, 31, 12, 0, 0, 0);
      const sunday = parseDateInput("sunday", "due", { now: saturday, defaultTimes: FACTORY_DEFAULT_TIMES });
      expect(sunday?.getTime()).toBe(local(2026, 11, 1, 17));
    } finally {
      if (saved === undefined) delete process.env.TZ;
      else process.env.TZ = saved;
    }
  });
});

describe("parseDateInput: calendar dates and timestamps", () => {
  it("reads YYYY-MM-DD as a local calendar day at the field's default time", () => {
    expect(parse("2026-12-24", "due")).toBe(local(2026, 12, 24, 17));
    expect(parse("2026-12-24", "defer")).toBe(local(2026, 12, 24, 0));
  });

  it("rejects a calendar date that does not exist", () => {
    expect(parse("2026-02-30", "due")).toBeNull();
    expect(parse("2026-13-01", "due")).toBeNull();
    expect(parse("2026-09-00", "due")).toBeNull();
  });

  it("keeps the time of a timestamp without an offset as local time", () => {
    expect(parse("2026-12-24T09:30", "due")).toBe(local(2026, 12, 24, 9, 30));
    expect(parse("2026-12-24T09:30:45", "due")).toBe(local(2026, 12, 24, 9, 30, 45));
    expect(parse("2026-12-24 09:30", "due")).toBe(local(2026, 12, 24, 9, 30));
  });

  it("keeps the instant of a timestamp with an offset", () => {
    expect(parse("2026-12-24T09:30:00Z", "due")).toBe(Date.parse("2026-12-24T09:30:00Z"));
    expect(parse("2026-12-24T09:30:00-07:00", "due")).toBe(Date.parse("2026-12-24T16:30:00Z"));
    expect(parse("2026-12-24T09:30:00.250+0900", "due")).toBe(Date.parse("2026-12-24T00:30:00.250Z"));
  });

  it("rejects a timestamp with an impossible date or time", () => {
    expect(parse("2026-12-24T25:00", "due")).toBeNull();
    expect(parse("2026-12-24T10:61", "due")).toBeNull();
    expect(parse("2026-02-30T10:00", "due")).toBeNull();
    expect(parse("2026-02-30T10:00:00Z", "due")).toBeNull();
  });
});

describe("parseDateInput: undocumented forms", () => {
  it.each(["last friday", "10/1/2026", "Oct 1", "3d", "next month", "not-a-date", ""])(
    "rejects %j",
    (input) => {
      expect(parse(input, "due")).toBeNull();
    }
  );
});

describe("parseDateInput: search bounds", () => {
  it("runs a 'before' bound to the end of the day", () => {
    expect(parse("2026-12-24", "before")).toBe(local(2026, 12, 24, 23, 59, 59, 999));
    expect(parse("today", "before")).toBe(local(2026, 12, 16, 23, 59, 59, 999));
  });

  it("starts an 'after' bound at the beginning of the day", () => {
    expect(parse("2026-12-24", "after")).toBe(local(2026, 12, 24, 0, 0, 0, 0));
  });
});

describe("parseDateInput: completion dates", () => {
  it("stamps noon on a bare date in the past", () => {
    expect(parse("2026-12-01", "completion")).toBe(local(2026, 12, 1, 12));
    expect(parse("yesterday", "completion")).toBe(local(2026, 12, 15, 12));
    expect(parse("-2d", "completion")).toBe(local(2026, 12, 14, 12));
  });

  it("stamps the current time on a bare date that is today", () => {
    expect(parse("today", "completion")).toBe(NOW.getTime());
    expect(parse("2026-12-16", "completion")).toBe(NOW.getTime());
  });

  it("keeps an explicit time", () => {
    expect(parse("2026-12-01T08:15", "completion")).toBe(local(2026, 12, 1, 8, 15));
  });
});

describe("parseDateInput: notification times", () => {
  it("keeps the current clock time on an offset", () => {
    expect(parse("+1d", "at")).toBe(local(2026, 12, 17, 10, 30, 15));
    expect(parse("+2w", "at")).toBe(local(2026, 12, 30, 10, 30, 15));
  });

  it("puts a day given without a time at the end of that day", () => {
    expect(parse("today", "at")).toBe(local(2026, 12, 16, 23, 59, 59, 999));
    expect(parse("tomorrow", "at")).toBe(local(2026, 12, 17, 23, 59, 59, 999));
  });

  it("keeps an explicit time", () => {
    expect(parse("2026-12-24 09:00", "at")).toBe(local(2026, 12, 24, 9));
  });
});

describe("parseCliDate", () => {
  const settingsRead = vi.mocked(runOmniJSJson);

  async function freshParseCliDate() {
    vi.resetModules();
    const mod = await import("../../../src/cli/dates-cli.js");
    return mod.parseCliDate;
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    settingsRead.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns an ISO string at the default time read from OmniFocus", async () => {
    settingsRead.mockResolvedValue({ due: "07:00:00", defer: "07:00:00", planned: "09:00" });
    const parseCliDate = await freshParseCliDate();

    expect(await parseCliDate("today", "due")).toBe(new Date(2026, 11, 16, 7).toISOString());
    expect(await parseCliDate("2026-12-24", "planned")).toBe(new Date(2026, 11, 24, 9).toISOString());
  });

  it("falls back to the factory times when the settings cannot be read", async () => {
    settingsRead.mockRejectedValue(new Error("OmniFocus is not running"));
    const parseCliDate = await freshParseCliDate();

    expect(await parseCliDate("today", "due")).toBe(new Date(2026, 11, 16, 17).toISOString());
    expect(await parseCliDate("today", "defer")).toBe(new Date(2026, 11, 16, 0).toISOString());
  });

  it("falls back to the factory time for a setting that is not a clock time", async () => {
    settingsRead.mockResolvedValue({ due: "null", defer: "06:30", planned: "undefined" });
    const parseCliDate = await freshParseCliDate();

    expect(await parseCliDate("today", "due")).toBe(new Date(2026, 11, 16, 17).toISOString());
    expect(await parseCliDate("today", "defer")).toBe(new Date(2026, 11, 16, 6, 30).toISOString());
    expect(await parseCliDate("today", "planned")).toBe(new Date(2026, 11, 16, 9).toISOString());
  });

  it("reads the settings once for several dates", async () => {
    settingsRead.mockResolvedValue({ due: "07:00:00", defer: "07:00:00", planned: "09:00" });
    const parseCliDate = await freshParseCliDate();

    await Promise.all([parseCliDate("today", "due"), parseCliDate("tomorrow", "defer")]);
    await parseCliDate("friday", "planned");

    expect(settingsRead).toHaveBeenCalledTimes(1);
  });

  it("does not read the settings for a date that carries its own time", async () => {
    const parseCliDate = await freshParseCliDate();

    expect(await parseCliDate("2026-12-24T09:30", "due")).toBe(new Date(2026, 11, 24, 9, 30).toISOString());
    expect(settingsRead).not.toHaveBeenCalled();
  });

  it("does not read the settings for a field OmniFocus has no default for", async () => {
    const parseCliDate = await freshParseCliDate();

    expect(await parseCliDate("2026-12-24", "before")).toBe(
      new Date(2026, 11, 24, 23, 59, 59, 999).toISOString()
    );
    expect(await parseCliDate("2026-12-01", "completion")).toBe(new Date(2026, 11, 1, 12).toISOString());
    expect(settingsRead).not.toHaveBeenCalled();
  });

  it("rejects an unparseable date as a usage error that names the accepted forms", async () => {
    const parseCliDate = await freshParseCliDate();

    const failure = await parseCliDate("last friday", "due").catch((e) => e);

    expect(failure).toBeInstanceOf(Error);
    expect(failure.name).toBe("UsageError");
    expect(failure.message).toBe(
      "Invalid due date: last friday. Expected today, tomorrow, yesterday, next week, " +
        "a weekday such as friday, an offset such as +3d or -2w, YYYY-MM-DD, or YYYY-MM-DDTHH:MM."
    );
    expect(settingsRead).not.toHaveBeenCalled();
  });

  it("names the flag in the error when a label is given", async () => {
    const parseCliDate = await freshParseCliDate();

    const failure = await parseCliDate("10/1/2026", "before", "due-before").catch((e) => e);

    expect(failure.message).toMatch(/^Invalid due-before date: 10\/1\/2026\./);
  });
});
