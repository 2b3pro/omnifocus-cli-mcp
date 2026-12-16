import { describe, it, expect, vi, beforeEach } from "vitest";
import { Command } from "commander";
import { registerListCommands } from "../../../src/cli/commands/list.js";
import { registerGetCommands } from "../../../src/cli/commands/get.js";
import { registerCompleteCommands } from "../../../src/cli/commands/complete.js";
import { registerAddCommands } from "../../../src/cli/commands/add.js";
import { registerProjectCommands } from "../../../src/cli/commands/project.js";
import { registerFolderCommands } from "../../../src/cli/commands/folder.js";
import { registerTagCommands } from "../../../src/cli/commands/tag.js";
import { buildListProjectsScript } from "../../../src/omnifocus/scripts/projects.js";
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

  // Bug 2026-12-16: `list projects` sent `folder`/`all` but the script reads
  // `status`/`folderId`/`folderName`, so -f was ignored and done/dropped leaked in.
  describe("list projects filters", () => {
    const run = async (...argv: string[]) => {
      const program = makeProgram();
      const listProjects = vi.fn().mockResolvedValue([]);
      registerListCommands(program, { listProjects } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});
      await program.parseAsync(["node", "of", "--json", "list", "projects", ...argv]);
      return listProjects.mock.calls[0][0];
    };

    it("defaults to active projects only", async () => {
      expect((await run()).status).toBe("active");
    });
    it("--on-hold widens to active + on hold", async () => {
      expect((await run("--on-hold")).status).toEqual(["active", "onHold"]);
    });
    it("--all clears the status filter, even with --on-hold", async () => {
      expect((await run("--all")).status).toBeNull();
      expect((await run("-a", "--on-hold")).status).toBeNull();
    });
    it("-f passes the folder through", async () => {
      expect(await run("-f", "eJnY2Hem8oR")).toEqual(expect.objectContaining({ folder: "eJnY2Hem8oR", status: "active" }));
    });

    it("buildListProjectsScript filters by folder id or name, by status list, and throws on an unknown folder", () => {
      const Project = { Status: { Active: "A", OnHold: "H", Done: "D", Dropped: "X" } };
      const Task = { Status: { Available: "av", Blocked: "bl" } };
      const fam = { id: { primaryKey: "fam1" }, name: "1—Family" };
      const work = { id: { primaryKey: "work1" }, name: "Work" };
      const Folder = { byIdentifier: (id: string) => [fam, work].find(f => f.id.primaryKey === id) ?? null };
      const mk = (id: string, status: string, parentFolder: any) => ({
        id: { primaryKey: id }, name: id, note: "", status, parentFolder, flagged: false,
        task: { added: null, modified: null, tags: [] }, flattenedTasks: [],
      });
      const flattenedProjects = [
        mk("famActive", "A", fam), mk("famHold", "H", fam), mk("famDone", "D", fam),
        mk("workActive", "A", work), mk("rootActive", "A", null),
      ];
      const byId = (target: any, id: string) => (id ? target.byIdentifier(id) : null);
      const runScript = (args: any) => {
        const fn = new Function("Project", "Task", "Folder", "flattenedProjects", "flattenedFolders", "byId", `return ${buildListProjectsScript(args)}`);
        return JSON.parse(fn(Project, Task, Folder, flattenedProjects, [fam, work], byId)).map((p: any) => p.id);
      };

      expect(runScript({ folder: "fam1", status: "active" })).toEqual(["famActive"]);
      expect(runScript({ folder: "1—Family", status: ["active", "onHold"] })).toEqual(["famActive", "famHold"]);
      expect(runScript({ folder: "fam1", status: null })).toEqual(["famActive", "famHold", "famDone"]);
      expect(runScript({ status: "active" })).toEqual(["famActive", "workActive", "rootActive"]);
      expect(() => runScript({ folder: "No such folder" })).toThrow("Folder not found: No such folder");
    });
  });

  // Bug 2026-12-16: aliases written as typed ("ls p", "tag rm") were registered
  // verbatim; Commander aliases are single words, so none of them could match.
  describe("spaced aliases", () => {
    it.each([
      [["ls", "p"], "listProjects", registerListCommands, {}],
      [["ls", "f"], "listFolders", registerListCommands, {}],
      [["proj", "done", "P1"], "completeProject", registerProjectCommands, { id: "P1" }],
      [["proj", "mod", "P1", "-n", "x"], "updateProject", registerProjectCommands, { id: "P1" }],
      [["folder", "create", "F"], "createFolder", registerFolderCommands, { name: "F" }],
      [["tag", "rm", "T1"], "deleteTag", registerTagCommands, { id: "T1" }],
      [["get", "pt", "P1"], "getProjectTasks", registerGetCommands, { projectId: "P1" }],
      [["get", "t", "T1"], "getTask", registerGetCommands, { id: "T1" }],
      [["add", "p", "X", "-f", "Fam"], "createProject", registerAddCommands, { name: "X", folder: "Fam" }],
    ] as const)("of %j calls %s", async (argv, method, register, expected) => {
      const program = makeProgram();
      const fn = vi.fn().mockResolvedValue([]);
      (register as any)(program, { [method]: fn } as any);
      vi.spyOn(console, "log").mockImplementation(() => {});
      await program.parseAsync(["node", "of", "--json", ...argv]);
      expect(fn).toHaveBeenCalledTimes(1);
      expect(fn.mock.calls[0][0]).toEqual(expect.objectContaining(expected));
    });
  });

  // Bug 2026-12-16: extra positionals were dropped silently (Commander 12 default),
  // so unquoted `of add Buy milk` created a task named "Buy".
  describe("excess positional arguments (real program)", () => {
    const parseReal = async (argv: string[]) => {
      const { program } = await import("../../../src/cli/index.js");
      const walk = (c: Command) => { c.exitOverride(); c.commands.forEach(walk); };
      walk(program);
      vi.spyOn(console, "log").mockImplementation(() => {});
      vi.spyOn(process.stderr, "write").mockImplementation(() => true);
      return program.parseAsync(["node", "of", "--no-preflight", "--dry-run", ...argv]);
    };

    it("rejects `of add Buy milk` instead of creating a task named \"Buy\"", async () => {
      await expect(parseReal(["add", "Buy", "milk"])).rejects.toMatchObject({ code: "commander.excessArguments" });
    });
    it("rejects excess arguments on a subcommand (`of add project X Y`)", async () => {
      await expect(parseReal(["add", "project", "X", "Y"])).rejects.toMatchObject({ code: "commander.excessArguments" });
    });
    it("still accepts a quoted multi-word name", async () => {
      await expect(parseReal(["add", "Buy milk"])).resolves.toBeDefined();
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
