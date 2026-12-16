import { describe, it, expect, vi, beforeEach } from "vitest";
import { Command } from "commander";
import { registerListCommands } from "../../../src/cli/commands/list.js";
import { registerGetCommands } from "../../../src/cli/commands/get.js";
import { registerCompleteCommands } from "../../../src/cli/commands/complete.js";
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
