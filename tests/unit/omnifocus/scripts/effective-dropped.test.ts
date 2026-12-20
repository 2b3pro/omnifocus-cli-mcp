import { describe, it, expect } from "vitest";
import { buildListProjectsScript, buildGetReviewQueueScript } from "../../../../src/omnifocus/scripts/projects.js";
import {
  buildDatabaseSummaryScript,
  buildDumpDatabaseScript,
  buildSearchScript,
} from "../../../../src/omnifocus/scripts/database.js";

// OmniFocus hides a project whose folder, or any folder above it, is dropped,
// while the project keeps its own status. These tests run the generated
// scripts against a small fake database with that shape.
const Project = { Status: { Active: "A", OnHold: "H", Done: "D", Dropped: "X" } };
const Task = {
  Status: { Available: "av", Blocked: "bl", Completed: "co", Dropped: "dr", Next: "nx", DueSoon: "ds", Overdue: "ov" },
  RepetitionMethod: { Fixed: "F", StartAfterCompletion: "SC", DueAfterCompletion: "DC" },
};

const live = { id: { primaryKey: "live" }, name: "Live", status: "fa", parent: null };
const gone = { id: { primaryKey: "gone" }, name: "Gone", status: "fx", parent: null };
const nested = { id: { primaryKey: "nested" }, name: "Nested", status: "fa", parent: gone };
const flattenedFolders = [live, gone, nested];
const Folder = {
  Status: { Active: "fa", Dropped: "fx" },
  byIdentifier: (id: string) => flattenedFolders.find((f) => f.id.primaryKey === id) ?? null,
};

const reviewDue = new Date(0);
const mk = (id: string, status: string, parentFolder: unknown) => ({
  id: { primaryKey: id }, name: `plan ${id}`, note: "", status, parentFolder, flagged: false,
  task: { added: null, modified: null, tags: [] }, flattenedTasks: [], nextReviewDate: reviewDue,
});
const flattenedProjects = [
  mk("liveActive", "A", live),
  mk("liveHold", "H", live),
  mk("rootActive", "A", null),
  mk("ownDropped", "X", live),
  mk("goneActive", "A", gone),
  mk("goneHold", "H", gone),
  mk("nestedActive", "A", nested),
  mk("goneDone", "D", gone),
];

const byId = (target: any, id: string) => (id ? target.byIdentifier(id) : null);

function run(script: string, extra: Record<string, unknown> = {}): any {
  const globals: Record<string, unknown> = {
    Project, Task, Folder, flattenedProjects, flattenedFolders, byId,
    flattenedTasks: [], flattenedTags: [], inbox: [], library: [], tags: [],
    Tag: { Status: { Active: "ta", OnHold: "th", Dropped: "tx" } },
    Perspective: { Custom: { all: [] } },
    ...extra,
  };
  const fn = new Function(...Object.keys(globals), `return ${script}`);
  return JSON.parse(fn(...Object.values(globals)));
}

const ids = (projects: any[]) => projects.map((p) => p.id);

describe("projects in dropped folders", () => {
  describe("list projects", () => {
    const list = (status: unknown) => run(buildListProjectsScript({ status } as any));

    it("leaves them out of the active projects", () => {
      expect(ids(list("active"))).toEqual(["liveActive", "rootActive"]);
    });

    it("leaves them out of the on-hold projects", () => {
      expect(ids(list(["active", "onHold"]))).toEqual(["liveActive", "liveHold", "rootActive"]);
    });

    it("lists them with the dropped projects, at any folder depth", () => {
      expect(ids(list("dropped"))).toEqual(["ownDropped", "goneActive", "goneHold", "nestedActive"]);
    });

    it("keeps a completed project completed", () => {
      expect(ids(list("done"))).toEqual(["goneDone"]);
    });

    it("lists every project when no status is asked for", () => {
      expect(list(null)).toHaveLength(flattenedProjects.length);
    });
  });

  describe("serialized project", () => {
    const byIdOf = (id: string) =>
      run(buildListProjectsScript({ status: null } as any)).find((p: any) => p.id === id);

    it("reports the project's own status and its effective one", () => {
      expect(byIdOf("goneActive")).toMatchObject({ status: "active", effectiveStatus: "dropped", effectivelyDropped: true });
      expect(byIdOf("goneHold")).toMatchObject({ status: "onHold", effectiveStatus: "dropped", effectivelyDropped: true });
      expect(byIdOf("nestedActive")).toMatchObject({ status: "active", effectiveStatus: "dropped", effectivelyDropped: true });
    });

    it("reports a project outside any dropped folder unchanged", () => {
      expect(byIdOf("liveActive")).toMatchObject({ status: "active", effectiveStatus: "active", effectivelyDropped: false });
      expect(byIdOf("liveHold")).toMatchObject({ status: "onHold", effectiveStatus: "onHold", effectivelyDropped: false });
      expect(byIdOf("rootActive")).toMatchObject({ status: "active", effectiveStatus: "active", effectivelyDropped: false });
    });

    it("reports a project dropped in its own right as dropped", () => {
      expect(byIdOf("ownDropped")).toMatchObject({ status: "dropped", effectiveStatus: "dropped", effectivelyDropped: true });
    });

    it("reports a completed project in a dropped folder as done", () => {
      expect(byIdOf("goneDone")).toMatchObject({ status: "done", effectiveStatus: "done", effectivelyDropped: false });
    });
  });

  it("are left out of the review queue", () => {
    expect(ids(run(buildGetReviewQueueScript()))).toEqual(["liveActive", "liveHold", "rootActive"]);
  });

  it("are left out of the summary's project count", () => {
    expect(run(buildDatabaseSummaryScript()).projectCount).toBe(2);
  });

  describe("search", () => {
    const search = (args: object) =>
      run(buildSearchScript({ query: "plan", ...args })).filter((r: any) => r.type === "project");

    it("leaves them out by default", () => {
      expect(ids(search({}))).toEqual(["liveActive", "liveHold", "rootActive"]);
    });

    it("includes them with all, marked dropped", () => {
      const found = search({ all: true });
      expect(ids(found)).toEqual(flattenedProjects.map((p) => p.id.primaryKey));
      expect(found.find((r: any) => r.id === "goneActive").status).toBe("dropped");
      expect(found.find((r: any) => r.id === "liveActive").status).toBe("active");
      expect(found.find((r: any) => r.id === "goneDone").status).toBe("done");
    });
  });

  describe("dump", () => {
    it("leaves them out unless completed and dropped items are included", () => {
      expect(ids(run(buildDumpDatabaseScript({})).projects)).toEqual(["liveActive", "liveHold", "rootActive"]);
      expect(run(buildDumpDatabaseScript({ includeCompleted: true })).projects).toHaveLength(flattenedProjects.length);
    });

    it("leaves them out of the summary's project count", () => {
      expect(run(buildDumpDatabaseScript({})).summary.projectCount).toBe(2);
    });
  });
});
