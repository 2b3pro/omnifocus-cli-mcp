import { serializeProjectFn, serializeTaskFn } from "../serializers.js";
import type { ReorderTaskArgs } from "../../types/omnifocus.js";

export function buildHoldProjectScript(idOrName: string): string {
  const argsJson = JSON.stringify({ idOrName });
  return `(() => {
    var args = JSON.parse(${JSON.stringify(argsJson)});
    ${serializeProjectFn}
    var project = byId(Project, args.idOrName);
    if (!project) {
      var matches = flattenedProjects.filter(function(p) { return p.name === args.idOrName; });
      if (matches.length > 0) project = matches[0];
    }
    if (!project) return JSON.stringify({ notFound: true });
    project.status = Project.Status.OnHold;
    return JSON.stringify(serializeProject(project));
  })()`;
}

export function buildActivateProjectScript(idOrName: string): string {
  const argsJson = JSON.stringify({ idOrName });
  return `(() => {
    var args = JSON.parse(${JSON.stringify(argsJson)});
    ${serializeProjectFn}
    var project = byId(Project, args.idOrName);
    if (!project) {
      var matches = flattenedProjects.filter(function(p) { return p.name === args.idOrName; });
      if (matches.length > 0) project = matches[0];
    }
    if (!project) return JSON.stringify({ notFound: true });
    project.status = Project.Status.Active;
    return JSON.stringify(serializeProject(project));
  })()`;
}

/**
 * Returns a raw JXA script (NOT OmniJS) that triggers an OmniFocus sync.
 *
 * Must be executed via runJXA: the OmniJS sandbox exposes no sync method
 * (`Database.sync` is undefined) and there is no /sync URL scheme, so this goes
 * through the application-level Apple Events command. The command must be
 * addressed to the document: a bare `app.synchronize()` returns without error
 * and without syncing (observed on OmniFocus 4: `syncing` stays false and
 * `lastSyncDate` does not move). Sync runs asynchronously; the script returns
 * as soon as it has been triggered.
 */
export function buildSyncScript(): string {
  return `(() => {
    const app = Application("OmniFocus");
    app.synchronize(app.defaultDocument);
    return JSON.stringify({ success: true, message: "Sync triggered" });
  })()`;
}

export function buildReorderTaskScript(args: ReorderTaskArgs): string {
  const argsJson = JSON.stringify(args);
  return `(() => {
    var args = JSON.parse(${JSON.stringify(argsJson)});
    ${serializeTaskFn}
    var task = byId(Task, args.taskId);
    if (!task) return JSON.stringify({ notFound: true });

    var parent = task.parentTask || task.containingProject;

    if (args.top) {
      moveTasks([task], parent.beginning);
    } else if (args.bottom) {
      moveTasks([task], parent.ending);
    } else if (args.before) {
      var target = byId(Task, args.before);
      if (target) moveTasks([task], target.before);
    } else if (args.after) {
      var target = byId(Task, args.after);
      if (target) moveTasks([task], target.after);
    }

    return JSON.stringify(serializeTask(task));
  })()`;
}

export function buildQuickEntryScript(args: any): string {
  const argsJson = JSON.stringify(args);
  return `(() => {
    var args = JSON.parse(${JSON.stringify(argsJson)});
    var qe = QuickEntry;
    qe.open();
    var task = qe.inbox.createTask(args.name || "");
    if (args.note) task.note = args.note;
    // ... more field mapping if needed
    return JSON.stringify({ success: true, opened: true });
  })()`;
}

export function buildGetForecastScript(days: number): string {
  return `(() => {
    ${serializeTaskFn}
    var now = new Date();
    var result = [];
    for (var i = 0; i < ${days}; i++) {
      var date = new Date(now);
      date.setDate(date.getDate() + i);
      date.setHours(0, 0, 0, 0);
      var end = new Date(date);
      end.setHours(23, 59, 59, 999);
      
      var tasks = flattenedTasks.filter(function(t) {
        return t.dueDate && t.dueDate >= date && t.dueDate <= end;
      });
      
      result.push({
        date: date.toISOString().split("T")[0],
        tasks: tasks.map(serializeTask)
      });
    }
    return JSON.stringify(result);
  })()`;
}
