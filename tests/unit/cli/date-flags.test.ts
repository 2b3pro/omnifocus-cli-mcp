import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { Command } from "commander";

vi.mock("../../../src/omnifocus/executor.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../../src/omnifocus/executor.js")>()),
  // The user's default times, as OmniFocus settings report them.
  runOmniJSJson: vi.fn().mockResolvedValue({ due: "07:00:00", defer: "06:00:00", planned: "09:30" }),
}));

import { registerAddCommands } from "../../../src/cli/commands/add.js";
import { registerModifyCommands } from "../../../src/cli/commands/modify.js";
import { registerSearchCommands } from "../../../src/cli/commands/search.js";
import { registerCompleteCommands } from "../../../src/cli/commands/complete.js";
import { registerListCommands } from "../../../src/cli/commands/list.js";
import { registerNotifyCommands } from "../../../src/cli/commands/notify.js";
import { registerQeCommands } from "../../../src/cli/commands/qe.js";
import { registerProjectCommands } from "../../../src/cli/commands/project.js";

// Wednesday 16 December 2026, 10:30:15 local time.
const NOW = new Date(2026, 11, 16, 10, 30, 15, 0);

function iso(y: number, mo: number, d: number, h = 0, mi = 0, s = 0, ms = 0): string {
  return new Date(y, mo - 1, d, h, mi, s, ms).toISOString();
}

function makeProgram() {
  const program = new Command();
  program
    .exitOverride()
    .option("--json", "Emit JSON to stdout")
    .option("--pretty", "Pretty-print JSON output")
    .option("-q, --quiet", "Emit only IDs on success")
    .option("--dry-run", "Show what would happen without making changes")
    .option("--no-preflight", "Skip OmniFocus connection check")
    .option("--schema <version>", "Specify JSON schema version", "1.0");
  return program;
}

async function run(
  register: (program: Command, client: any) => void,
  method: string,
  argv: string[],
  result: unknown = { id: "t1", name: "x" }
) {
  const program = makeProgram();
  const call = vi.fn().mockResolvedValue(result);
  register(program, { [method]: call });
  await program.parseAsync(["node", "of", "--json", ...argv]);
  return call;
}

describe("date flags", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("add task gives each bare date its own field's default time", async () => {
    const createTask = await run(registerAddCommands, "createTask", [
      "add", "task", "x", "--due", "2026-12-24", "--defer", "2026-12-23", "--planned", "friday",
    ]);

    expect(createTask).toHaveBeenCalledWith(expect.objectContaining({
      dueDate: iso(2026, 12, 24, 7),
      deferDate: iso(2026, 12, 23, 6),
      plannedDate: iso(2026, 12, 18, 9, 30),
    }));
  });

  it("add task rejects an unparseable date and creates nothing", async () => {
    const program = makeProgram();
    const createTask = vi.fn();
    registerAddCommands(program, { createTask } as any);

    const failure = await program
      .parseAsync(["node", "of", "--json", "add", "task", "x", "--due", "last friday"])
      .catch((e) => e);

    expect(failure.name).toBe("UsageError");
    expect(failure.message).toMatch(/^Invalid due date: last friday\./);
    expect(createTask).not.toHaveBeenCalled();
  });

  it("add project gives a bare date its field's default time", async () => {
    const createProject = await run(registerAddCommands, "createProject", [
      "add", "project", "p", "--due", "tomorrow", "--defer", "today",
    ]);

    expect(createProject).toHaveBeenCalledWith(expect.objectContaining({
      dueDate: iso(2026, 12, 17, 7),
      deferDate: iso(2026, 12, 16, 6),
    }));
  });

  it("modify gives a bare date its field's default time", async () => {
    const updateTask = await run(registerModifyCommands, "updateTask", [
      "modify", "abc", "--due", "+3d", "--planned", "2026-12-24",
    ]);

    expect(updateTask).toHaveBeenCalledWith(expect.objectContaining({
      dueDate: iso(2026, 12, 19, 7),
      plannedDate: iso(2026, 12, 24, 9, 30),
    }));
  });

  it("modify passes a well-formed --due-by offset through", async () => {
    const updateTask = await run(registerModifyCommands, "updateTask", ["modify", "abc", "--due-by", "+3d"]);

    expect(updateTask).toHaveBeenCalledWith(expect.objectContaining({ dueBy: "+3d" }));
  });

  it("modify rejects a malformed --defer-by offset and changes nothing", async () => {
    const program = makeProgram();
    const updateTask = vi.fn();
    registerModifyCommands(program, { updateTask } as any);

    const failure = await program
      .parseAsync(["node", "of", "--json", "modify", "abc", "--defer-by", "3d"])
      .catch((e) => e);

    expect(failure.name).toBe("UsageError");
    expect(failure.message).toMatch(/^Invalid --defer-by offset: 3d\./);
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("project modify gives a bare date its field's default time", async () => {
    const updateProject = await run(registerProjectCommands, "updateProject", [
      "project", "modify", "abc", "--defer", "2026-12-24",
    ]);

    expect(updateProject).toHaveBeenCalledWith(expect.objectContaining({
      deferDate: iso(2026, 12, 24, 6),
    }));
  });

  it("search treats a bare bound as the whole day", async () => {
    const search = await run(registerSearchCommands, "search", [
      "search", "--due-before", "2026-12-24", "--due-after", "2026-12-20",
    ], []);

    expect(search).toHaveBeenCalledWith(expect.objectContaining({
      dueBefore: iso(2026, 12, 24, 23, 59, 59, 999),
      dueAfter: iso(2026, 12, 20, 0, 0, 0, 0),
    }));
  });

  it("search names the flag when its date is unparseable", async () => {
    const program = makeProgram();
    const search = vi.fn();
    registerSearchCommands(program, { search } as any);

    const failure = await program
      .parseAsync(["node", "of", "--json", "search", "--due-before", "10/1/2026"])
      .catch((e) => e);

    expect(failure.message).toMatch(/^Invalid due-before date: 10\/1\/2026\./);
    expect(search).not.toHaveBeenCalled();
  });

  it("list today runs to the end of today", async () => {
    const listTasks = await run(registerListCommands, "listTasks", ["list", "today"], []);

    expect(listTasks).toHaveBeenCalledWith(expect.objectContaining({
      dueBefore: iso(2026, 12, 16, 23, 59, 59, 999),
    }));
  });

  it("complete --on stamps noon on a bare past date", async () => {
    const completeTask = await run(registerCompleteCommands, "completeTask", [
      "complete", "abc", "--on", "2026-12-01",
    ]);

    expect(completeTask).toHaveBeenCalledWith(expect.objectContaining({
      completionDate: iso(2026, 12, 1, 12),
    }));
  });

  it("complete --on today stamps the current time", async () => {
    const completeTask = await run(registerCompleteCommands, "completeTask", [
      "complete", "abc", "--on", "today",
    ]);

    expect(completeTask).toHaveBeenCalledWith(expect.objectContaining({
      completionDate: NOW.toISOString(),
    }));
  });

  it("notify add --at keeps the clock time on an offset", async () => {
    const addTaskNotification = await run(registerNotifyCommands, "addTaskNotification", [
      "notify", "add", "abc", "--at", "+1d",
    ]);

    expect(addTaskNotification).toHaveBeenCalledWith(expect.objectContaining({
      absoluteDate: iso(2026, 12, 17, 10, 30, 15),
    }));
  });

  it("notify add --at reads a local date and time", async () => {
    const addTaskNotification = await run(registerNotifyCommands, "addTaskNotification", [
      "notify", "add", "abc", "--at", "2026-12-24 09:00",
    ]);

    expect(addTaskNotification).toHaveBeenCalledWith(expect.objectContaining({
      absoluteDate: iso(2026, 12, 24, 9),
    }));
  });

  it("qe gives a bare date its field's default time", async () => {
    const quickEntry = await run(registerQeCommands, "quickEntry", [
      "qe", "x", "--due", "friday", "--defer", "tomorrow",
    ]);

    expect(quickEntry).toHaveBeenCalledWith(expect.objectContaining({
      due: iso(2026, 12, 18, 7),
      defer: iso(2026, 12, 17, 6),
    }));
  });
});
