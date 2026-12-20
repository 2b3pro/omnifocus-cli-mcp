import { describe, it, expect, vi, beforeEach } from "vitest";
import { Command } from "commander";
import { registerListCommands } from "../../../src/cli/commands/list.js";
import { registerGetCommands } from "../../../src/cli/commands/get.js";
import { registerCompleteCommands } from "../../../src/cli/commands/complete.js";
import { registerAddCommands } from "../../../src/cli/commands/add.js";
import { registerProjectCommands } from "../../../src/cli/commands/project.js";
import { registerFolderCommands } from "../../../src/cli/commands/folder.js";
import { registerTagCommands } from "../../../src/cli/commands/tag.js";
import { registerSearchCommands } from "../../../src/cli/commands/search.js";
import { registerDropCommands } from "../../../src/cli/commands/drop.js";
import { buildSearchScript } from "../../../src/omnifocus/scripts/database.js";
import { buildListProjectsScript } from "../../../src/omnifocus/scripts/projects.js";
import { buildDropTaskScript, buildListTasksScript } from "../../../src/omnifocus/scripts/tasks.js";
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
    it("shows a project in a dropped folder as dropped", async () => {
      const program = makeProgram();
      const listProjects = vi.fn().mockResolvedValue([
        { id: "p1", name: "Hidden", status: "active", effectiveStatus: "dropped" },
        { id: "p2", name: "Paused", status: "onHold", effectiveStatus: "onHold" },
      ]);
      registerListCommands(program, { listProjects } as any);
      const log = vi.spyOn(console, "log").mockImplementation(() => {});

      await program.parseAsync(["node", "of", "--json", "list", "projects", "--all"]);

      const printed = JSON.parse(log.mock.calls[0][0]);
      expect(printed.projects.map((p: any) => p.status)).toEqual(["dropped", "on hold"]);
    });
    it("-f passes the folder through", async () => {
      expect(await run("-f", "eJnY2Hem8oR")).toEqual(expect.objectContaining({ folder: "eJnY2Hem8oR", status: "active" }));
    });

    it("buildListProjectsScript filters by folder id or name, by status list, and throws on an unknown folder", () => {
      const Project = { Status: { Active: "A", OnHold: "H", Done: "D", Dropped: "X" } };
      const Task = { Status: { Available: "av", Blocked: "bl" } };
      const fam = { id: { primaryKey: "fam1" }, name: "1—Family" };
      const work = { id: { primaryKey: "work1" }, name: "Work" };
      const Folder = { Status: { Dropped: "fx" }, byIdentifier: (id: string) => [fam, work].find(f => f.id.primaryKey === id) ?? null };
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

  // Bug 2026-12-20: search skipped completed tasks but not dropped ones, and its
  // JSON had only id and name, so a caller could not tell a dropped task from an open one.
  describe("search status", () => {
    const Task = {
      Status: { Available: "A", Blocked: "B", Completed: "C", Dropped: "D", Next: "N", DueSoon: "S", Overdue: "O" },
      RepetitionMethod: { Fixed: "F", StartAfterCompletion: "SC", DueAfterCompletion: "DC" },
    };
    const flattenedTasks = Object.entries(Task.Status).map(([name, taskStatus]) => ({
      id: { primaryKey: name }, name: `foo ${name}`, note: "", taskStatus, flagged: false, tags: [], dueDate: null,
    }));
    const runScript = (args: any) => {
      const fn = new Function("Task", "Project", "flattenedTasks", "flattenedProjects", "flattenedFolders", "flattenedTags", `return ${buildSearchScript(args)}`);
      return JSON.parse(fn(Task, { Status: {} }, flattenedTasks, [], [], []));
    };

    it("leaves out completed and dropped tasks by default", () => {
      expect(runScript({ query: "foo" }).map((t: any) => t.id)).toEqual(["Available", "Blocked", "Next", "DueSoon", "Overdue"]);
    });

    it("includes both with all, and reports every task's status in the serializer vocabulary", () => {
      const statusById = Object.fromEntries(runScript({ query: "foo", all: true }).map((t: any) => [t.id, t.status]));
      expect(statusById).toEqual({
        Available: "available", Blocked: "blocked", Completed: "completed", Dropped: "dropped",
        Next: "next", DueSoon: "dueSoon", Overdue: "overdue",
      });
    });

    it("carries status through to `of --json search`", async () => {
      const program = makeProgram();
      const search = vi.fn().mockResolvedValue([{ type: "task", id: "t1", name: "foo", note: "", status: "overdue" }]);
      registerSearchCommands(program, { search } as any);
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      await program.parseAsync(["node", "of", "--json", "search", "foo"]);
      expect(JSON.parse(log.mock.calls[0][0]).tasks).toEqual([{ type: "task", id: "t1", name: "foo", status: "overdue" }]);
    });

    it("marks dropped and completed tasks in human output", async () => {
      const program = makeProgram();
      const search = vi.fn().mockResolvedValue([
        { type: "task", id: "t1", name: "open", status: "available" },
        { type: "task", id: "t2", name: "gone", status: "dropped" },
        { type: "task", id: "t3", name: "done", status: "completed" },
        { type: "project", id: "p1", name: "proj", status: "active" },
        { type: "project", id: "p2", name: "old proj", status: "done" },
      ]);
      registerSearchCommands(program, { search } as any);
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      await program.parseAsync(["node", "of", "search", "foo", "--all"]);
      expect(log.mock.calls.slice(0, 5).map(c => c[0])).toEqual(["◯ open (t1)", "❌ gone (t2)", "✅ done (t3)", "📁 proj (p1)", "✅ old proj (p2)"]);
    });
  });

  // Bug 2026-12-20: plain text search returned dropped and done projects, unmarked,
  // and every project twice: OmniFocus also lists each project's root task.
  describe("search projects", () => {
    const Task = {
      Status: { Available: "A", Blocked: "B", Completed: "C", Dropped: "D", Next: "N", DueSoon: "S", Overdue: "O" },
      RepetitionMethod: { Fixed: "F", StartAfterCompletion: "SC", DueAfterCompletion: "DC" },
    };
    const Project = { Status: { Active: "PA", OnHold: "PH", Done: "PD", Dropped: "PX" } };
    const flattenedProjects = Object.entries(Project.Status).map(([name, status]) => ({ id: { primaryKey: name }, name: `foo ${name}`, note: "", status }));
    const flattenedTasks = [
      ...flattenedProjects.map((project) => ({ id: project.id, name: project.name, note: "", project, taskStatus: "A", flagged: true, tags: [], dueDate: null })),
      { id: { primaryKey: "t1" }, name: "foo task", note: "", project: null, taskStatus: "A", flagged: true, tags: [], dueDate: null },
    ];
    const runScript = (args: any) => {
      const fn = new Function("Task", "Project", "flattenedTasks", "flattenedProjects", "flattenedFolders", "flattenedTags", `return ${buildSearchScript(args)}`);
      return JSON.parse(fn(Task, Project, flattenedTasks, flattenedProjects, [], []));
    };

    it("lists each open project once, with its type and status, and leaves out done and dropped ones", () => {
      expect(runScript({ query: "foo" }).map((x: any) => [x.type, x.id, x.status])).toEqual([
        ["task", "t1", "available"], ["project", "Active", "active"], ["project", "OnHold", "onHold"],
      ]);
    });
    it("includes done and dropped projects with all, each marked", () => {
      expect(runScript({ query: "foo", all: true }).filter((x: any) => x.type === "project").map((x: any) => x.status)).toEqual(["active", "onHold", "done", "dropped"]);
    });
    it("still returns a project's root task when a task filter is set", () => {
      expect(runScript({ flagged: true, query: "foo Active" }).map((x: any) => x.id)).toEqual(["Active"]);
    });
    it("carries the type through to `of --json search`", async () => {
      const program = makeProgram();
      registerSearchCommands(program, { search: vi.fn().mockResolvedValue([{ type: "project", id: "p1", name: "foo", note: "", status: "onHold" }]) } as any);
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      await program.parseAsync(["node", "of", "--json", "search", "foo"]);
      expect(JSON.parse(log.mock.calls[0][0]).tasks).toEqual([{ type: "project", id: "p1", name: "foo", status: "on hold" }]);
    });
  });

  // Bug 2026-12-20: drop(false) on a repeating task drops a copy of the current
  // occurrence and moves the original (same ID) to its next date, but `of drop`
  // reported a plain drop and had no way to end the series.
  describe("drop on a repeating task", () => {
    const Task = {
      Status: { Available: "A", Dropped: "D" },
      RepetitionMethod: { Fixed: "F" },
      byIdentifier: (_id: string): any => null,
    };
    // Mimics what OmniFocus was measured to do. `remaining` is how many
    // occurrences follow the current one.
    const runScript = (task: { rule: boolean; remaining: number }, allOccurrences?: boolean) => {
      const t: any = {
        id: { primaryKey: "t1" }, name: "Water plants", note: "", tags: [], taskStatus: "A", dropDate: null,
        dueDate: new Date("2027-01-09T00:00:00Z"),
        repetitionRule: task.rule ? { ruleString: "FREQ=WEEKLY", method: "F" } : null,
        drop(all: boolean) {
          if (task.rule && !all && task.remaining > 0) { t.dueDate = new Date("2027-01-16T00:00:00Z"); return; }
          t.taskStatus = "D";
          t.dropDate = new Date("2026-12-20T00:00:00Z");
        },
      };
      const byId = () => t;
      return JSON.parse(new Function("Task", "byId", `return ${buildDropTaskScript("t1", allOccurrences)}`)(Task, byId));
    };

    it("says the task rolled to its next occurrence", () => {
      const r = runScript({ rule: true, remaining: 5 });
      expect(r).toMatchObject({ id: "t1", dropped: false, status: "available", rolledToNext: true });
      expect(r.notice).toContain("Water plants (t1)");
      expect(r.notice).toContain("still open");
      expect(r.notice).toContain("--all-occurrences");
    });

    it.each([
      ["a repeating task with allOccurrences", { rule: true, remaining: 5 }, true],
      ["the last occurrence of a series", { rule: true, remaining: 0 }, undefined],
      ["a task that does not repeat", { rule: false, remaining: 0 }, undefined],
    ] as const)("reports a plain drop for %s", (_label, task, all) => {
      const r = runScript(task, all);
      expect(r).toMatchObject({ dropped: true, status: "dropped", rolledToNext: false });
      expect(r.notice).toBeUndefined();
    });

    const runCli = async (argv: string[], ...results: any[]) => {
      const program = makeProgram();
      const dropTask = vi.fn();
      for (const r of results) dropTask.mockResolvedValueOnce(r);
      registerDropCommands(program, { dropTask } as any);
      const log = vi.spyOn(console, "log").mockImplementation(() => {});
      await program.parseAsync(["node", "of", ...argv]);
      return { dropTask, lines: log.mock.calls.map(c => c[0]) };
    };
    const rolled = { id: "t1", name: "Water plants", status: "available", rolledToNext: true, notice: "t1 rolled" };
    const plain = { id: "t2", name: "Old", status: "dropped", rolledToNext: false };

    it("passes --all-occurrences to the client, and nothing by default", async () => {
      expect((await runCli(["--json", "drop", "t2", "--all-occurrences"], plain)).dropTask).toHaveBeenCalledWith({ id: "t2", allOccurrences: true });
      expect((await runCli(["--json", "drop", "t2"], plain)).dropTask).toHaveBeenCalledWith({ id: "t2" });
    });

    it("shows the notice for one ID in JSON and human output, keeping the task in `message`", async () => {
      const json = JSON.parse((await runCli(["--json", "drop", "t1"], rolled)).lines[0]);
      expect(json).toMatchObject({ id: "t1", notice: "t1 rolled", message: { id: "t1", rolledToNext: true } });
      expect((await runCli(["drop", "t1"], rolled)).lines).toContain("t1 rolled");
    });

    it("shows the notice when several IDs are dropped", async () => {
      const { lines } = await runCli(["--json", "drop", "t2", "t1"], plain, rolled);
      expect(JSON.parse(lines[0])).toMatchObject({ message: "Processed 2 items", notice: "t1 rolled" });
      expect((await runCli(["drop", "t2", "t1"], plain, rolled)).lines).toEqual(["Processed 2 items", "t1 rolled"]);
    });

    it("adds no notice when nothing rolled", async () => {
      expect(JSON.parse((await runCli(["--json", "drop", "t2"], plain)).lines[0])).not.toHaveProperty("notice");
      expect(JSON.parse((await runCli(["--json", "drop", "t2", "t2"], plain, plain)).lines[0])).not.toHaveProperty("notice");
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
