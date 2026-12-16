import { describe, it, expect, vi, beforeEach } from "vitest";
import { Command } from "commander";
import { registerListCommands } from "../../../src/cli/commands/list.js";
import { registerGetCommands } from "../../../src/cli/commands/get.js";
import { registerCompleteCommands } from "../../../src/cli/commands/complete.js";
import { registerAddCommands } from "../../../src/cli/commands/add.js";
import { buildListTasksScript } from "../../../src/omnifocus/scripts/tasks.js";
import { TimeoutError } from "../../../src/utils/errors.js";
import { mapErrorToExitCode, EXIT_CODES } from "../../../src/cli/exit-codes.js";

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

describe("CLI list/get/complete regression tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("list flagged", () => {
    it("excludes completed and dropped tasks by default (completed: false)", async () => {
      const program = makeProgram();
      const listTasks = vi.fn().mockResolvedValue([]);
      registerListCommands(program, { listTasks } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync(["node", "of", "--json", "list", "flagged", "--full"]);

      expect(listTasks).toHaveBeenCalledTimes(1);
      expect(listTasks).toHaveBeenCalledWith(
        expect.objectContaining({
          flagged: true,
          completed: false,
          limit: 100,
        }),
      );
    });

    it("includes completed and dropped tasks when --all / -a is passed", async () => {
      const program = makeProgram();
      const listTasks = vi.fn().mockResolvedValue([]);
      registerListCommands(program, { listTasks } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync(["node", "of", "--json", "list", "flagged", "--all", "--limit", "25"]);

      expect(listTasks).toHaveBeenCalledTimes(1);
      expect(listTasks).toHaveBeenCalledWith(
        expect.objectContaining({
          flagged: true,
          completed: null,
          limit: 25,
        }),
      );
    });

    it("buildListTasksScript filters completed and dropped tasks when completed is false, and keeps them when completed is null", () => {
      const Task = {
        Status: {
          Available: "Available",
          Blocked: "Blocked",
          Completed: "Completed",
          Dropped: "Dropped",
          Next: "Next",
          DueSoon: "DueSoon",
          Overdue: "Overdue",
        },
        RepetitionMethod: {
          Fixed: "Fixed",
          StartAfterCompletion: "StartAfterCompletion",
          DueAfterCompletion: "DueAfterCompletion",
        },
      };

      const makeTask = (id: string, taskStatus: string, effectiveFlagged = true) => ({
        id: { primaryKey: id },
        name: `Task ${id}`,
        note: "",
        flagged: effectiveFlagged,
        effectiveFlagged,
        taskStatus,
        deferDate: null,
        dueDate: null,
        completionDate: null,
        droppedDate: null,
        added: null,
        modified: null,
        plannedDate: null,
        effectiveDueDate: null,
        effectiveDeferDate: null,
        effectivePlannedDate: null,
        estimatedMinutes: null,
        containingProject: null,
        parent: null,
        tags: [],
        hasChildren: false,
        sequential: false,
        completedByChildren: false,
        inInbox: false,
        repetitionRule: null,
      });

      const flattenedTasks = [
        makeTask("avail", Task.Status.Available, true),
        makeTask("blocked", Task.Status.Blocked, true),
        makeTask("overdue", Task.Status.Overdue, true),
        makeTask("done", Task.Status.Completed, true),
        makeTask("dropped", Task.Status.Dropped, true),
        makeTask("unflagged", Task.Status.Available, false),
      ];

      const runScript = (args: any) => {
        const script = buildListTasksScript(args);
        const fn = new Function("Task", "flattenedTasks", "inbox", `return ${script}`);
        return JSON.parse(fn(Task, flattenedTasks, []));
      };

      const activeOnly = runScript({ flagged: true, completed: false, limit: 100 });
      expect(activeOnly.map((t: any) => t.id)).toEqual(["avail", "blocked", "overdue"]);

      const includeAll = runScript({ flagged: true, completed: null, limit: 100 });
      expect(includeAll.map((t: any) => t.id)).toEqual(["avail", "blocked", "overdue", "done", "dropped"]);
    });
  });

  describe("list inbox", () => {
    it("excludes completed tasks by default and includes them with --all", async () => {
      const program = makeProgram();
      const listTasks = vi.fn().mockResolvedValue([]);
      registerListCommands(program, { listTasks } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync(["node", "of", "list", "inbox"]);
      expect(listTasks).toHaveBeenLastCalledWith(
        expect.objectContaining({ inInbox: true, completed: false, limit: 100 }),
      );

      await program.parseAsync(["node", "of", "list", "inbox", "-a"]);
      expect(listTasks).toHaveBeenLastCalledWith(
        expect.objectContaining({ inInbox: true, completed: null, limit: 100 }),
      );
    });
  });

  describe("get project-tasks", () => {
    it("maps --all to includeCompleted: true", async () => {
      const program = makeProgram();
      const getProjectTasks = vi.fn().mockResolvedValue([]);
      registerGetCommands(program, { getProjectTasks } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync(["node", "of", "get", "project-tasks", "proj-1", "--all"]);
      expect(getProjectTasks).toHaveBeenCalledWith(
        expect.objectContaining({ projectId: "proj-1", includeCompleted: true, limit: 100 }),
      );
    });
  });

  // Bug 2026-12-16: the parent `add` (task) command declares -f/--flagged, -n, -d,
  // -t, --defer, --planned, --tags. Commander let the parent consume those flags
  // before dispatching, so `add project X -f <folder>` created X at the root and
  // silently dropped the folder, note, due date and tag.
  describe("add project / add batch option routing", () => {
    it("routes short flags on `add project` to the subcommand, not the parent task command", async () => {
      const program = makeProgram();
      const createProject = vi.fn().mockResolvedValue({ id: "p1", name: "X" });
      const createTask = vi.fn();
      registerAddCommands(program, { createProject, createTask } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync([
        "node", "of", "--json", "add", "project", "Lakeview / Sun election",
        "-f", "eJnY2Hem8oR", "--parallel", "-n", "a note", "-t", "Errand", "--tags", "a,b",
      ]);

      expect(createTask).not.toHaveBeenCalled();
      expect(createProject).toHaveBeenCalledTimes(1);
      expect(createProject).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Lakeview / Sun election",
          folder: "eJnY2Hem8oR",
          sequential: false,
          note: "a note",
          tag: "Errand",
          tags: ["a", "b"],
        }),
      );
    });

    it("routes --folder long form plus -n/-d/--flagged on `add project`", async () => {
      const program = makeProgram();
      const createProject = vi.fn().mockResolvedValue({ id: "p1", name: "X" });
      registerAddCommands(program, { createProject } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync([
        "node", "of", "add", "project", "X", "--folder", "1—Family",
        "-n", "note", "-d", "tomorrow", "--flagged", "--json",
      ]);

      const args = createProject.mock.calls[0][0];
      expect(args.folder).toBe("1—Family");
      expect(args.note).toBe("note");
      expect(args.flagged).toBe(true);
      expect(typeof args.dueDate).toBe("string");
    });

    it("routes -f to --folder on `add batch`", async () => {
      const program = makeProgram();
      const batchCreateTasks = vi.fn().mockResolvedValue([]);
      registerAddCommands(program, { batchCreateTasks } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});
      const stdin = process.stdin as any;
      const origTTY = stdin.isTTY;
      const origIter = stdin[Symbol.asyncIterator];
      stdin.isTTY = false;
      stdin[Symbol.asyncIterator] = async function* () { yield Buffer.from(""); };
      try {
        await program.parseAsync(["node", "of", "add", "batch", "-f", "1—Family", "--json"]);
      } finally {
        stdin.isTTY = origTTY;
        stdin[Symbol.asyncIterator] = origIter;
      }

      expect(batchCreateTasks).toHaveBeenCalledWith(expect.objectContaining({ folder: "1—Family" }));
    });

    it("still treats -f as --flagged on the plain `add <task>` command", async () => {
      const program = makeProgram();
      const createTask = vi.fn().mockResolvedValue({ id: "t1", name: "Buy milk" });
      const createProject = vi.fn();
      registerAddCommands(program, { createTask, createProject } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync(["node", "of", "--json", "add", "Buy milk", "-f", "-n", "2%", "-p", "Errands"]);

      expect(createProject).not.toHaveBeenCalled();
      expect(createTask).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Buy milk", flagged: true, note: "2%", project: "Errands" }),
      );
    });
  });

  describe("complete timeout propagation", () => {
    it("rejects with TimeoutError and maps to non-zero EXIT_CODES.TIMEOUT (5)", async () => {
      const program = makeProgram();
      const completeTask = vi.fn().mockRejectedValue(new TimeoutError());
      registerCompleteCommands(program, { completeTask } as any);

      let caught: unknown;
      try {
        await program.parseAsync(["node", "of", "complete", "task-timeout-1"]);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(TimeoutError);
      expect(mapErrorToExitCode(caught)).toBe(EXIT_CODES.TIMEOUT);
      expect(mapErrorToExitCode(caught)).not.toBe(EXIT_CODES.OK);
    });
  });
});
