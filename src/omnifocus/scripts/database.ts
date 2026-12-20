import { serializeTaskFn, serializeTaskWithChildrenFn, serializeProjectFn, serializeFolderFn, serializeFolderWithChildrenFn, serializeTagFn, serializeTagWithChildrenFn, serializePerspectiveFn, projectStatusFns } from "../serializers.js";
import type { DumpDatabaseArgs, SearchArgs } from "../../types/omnifocus.js";

export function buildDatabaseSummaryScript(): string {
  return `(() => {
  ${projectStatusFns}
  var inboxItems = inbox.filter(function(t) { return t.taskStatus === Task.Status.Available; });
  var projects = flattenedProjects.filter(function(p) { return projectEffectiveStatus(p) === "active"; });
  var tagsList = flattenedTags;
  var folders = flattenedFolders;

  var allTasks = flattenedTasks;
  var available = allTasks.filter(function(t) { return t.taskStatus === Task.Status.Available; });
  // Task.Status is mutually exclusive: a past-due task's status is Overdue, never
  // Available, so intersecting Available with a past dueDate could never match.
  var dueSoon = allTasks.filter(function(t) { return t.taskStatus === Task.Status.DueSoon; });
  var overdue = allTasks.filter(function(t) { return t.taskStatus === Task.Status.Overdue; });
  // Match OmniFocus's Flagged perspective: effectiveFlagged so children of a flagged
  // project count, across every status except Completed/Dropped so flagged
  // Overdue/DueSoon/Blocked/Next tasks aren't silently dropped.
  var flagged = allTasks.filter(function(t) {
    return t.effectiveFlagged
      && t.taskStatus !== Task.Status.Completed
      && t.taskStatus !== Task.Status.Dropped;
  });

  return JSON.stringify({
    inboxCount: inboxItems.length,
    projectCount: projects.length,
    tagCount: tagsList.length,
    folderCount: folders.length,
    availableTaskCount: available.length,
    dueSoonTaskCount: dueSoon.length,
    overdueTaskCount: overdue.length,
    flaggedTaskCount: flagged.length
  });
})()`;
}

export function buildSearchScript(queryOrArgs: string | SearchArgs, limit = 50): string {
  const args: SearchArgs = typeof queryOrArgs === "string"
    ? { query: queryOrArgs, limit }
    : { limit: queryOrArgs.limit ?? 50, ...queryOrArgs };
  const argsJson = JSON.stringify(args);
  return `(() => {
  var args = JSON.parse(${JSON.stringify(argsJson)});
  ${serializeTaskFn}
  var query = (args.query || "").toLowerCase();
  var limit = args.limit || 50;
  // Task-specific filters; when any is set, only tasks are returned.
  var tagNamesAll = args.tagNames && args.tagNames.length > 0 ? args.tagNames : null;
  var tagNamesAny = args.tagNamesAny && args.tagNamesAny.length > 0 ? args.tagNamesAny : null;
  var hasTaskFilter = !!(args.project || args.tag || tagNamesAll || tagNamesAny || args.flagged || args.available || args.dueBefore || args.dueAfter);
  var dueBefore = args.dueBefore ? new Date(args.dueBefore) : null;
  var dueAfter = args.dueAfter ? new Date(args.dueAfter) : null;

  var results = [];

  var tasks = flattenedTasks;
  for (var i = 0; i < tasks.length && results.length < limit; i++) {
    var t = tasks[i];
    // A project's root task is the project itself, which plain text search lists below.
    if (!hasTaskFilter && t.project) continue;
    if (query && t.name.toLowerCase().indexOf(query) === -1 && (t.note || "").toLowerCase().indexOf(query) === -1) continue;
    if (!args.all && (t.taskStatus === Task.Status.Completed || t.taskStatus === Task.Status.Dropped)) continue;
    if (args.flagged === true && !t.flagged) continue;
    if (args.available === true && t.taskStatus !== Task.Status.Available) continue;
    if (args.project) {
      var cp = t.containingProject;
      if (!cp || (cp.id.primaryKey !== args.project && cp.name !== args.project)) continue;
    }
    if (args.tag) {
      var tagged = false;
      var tt = t.tags;
      for (var k = 0; k < tt.length; k++) {
        if (tt[k].id.primaryKey === args.tag || tt[k].name === args.tag) { tagged = true; break; }
      }
      if (!tagged) continue;
    }
    if (tagNamesAll || tagNamesAny) {
      var taskTagKeys = t.tags.map(function(tg) { return tg.name; })
        .concat(t.tags.map(function(tg) { return tg.id.primaryKey; }));
      if (tagNamesAll) {
        var hasAll = true;
        for (var a = 0; a < tagNamesAll.length; a++) {
          if (taskTagKeys.indexOf(tagNamesAll[a]) === -1) { hasAll = false; break; }
        }
        if (!hasAll) continue;
      }
      if (tagNamesAny) {
        var hasAny = false;
        for (var b = 0; b < tagNamesAny.length; b++) {
          if (taskTagKeys.indexOf(tagNamesAny[b]) !== -1) { hasAny = true; break; }
        }
        if (!hasAny) continue;
      }
    }
    if (dueBefore && (!t.dueDate || t.dueDate > dueBefore)) continue;
    if (dueAfter && (!t.dueDate || t.dueDate < dueAfter)) continue;
    results.push({ type: "task", id: t.id.primaryKey, name: t.name, note: (t.note || "").substring(0, 200), status: _taskStatusMap[t.taskStatus] || "unknown" });
  }

  // Projects/folders/tags are only included for plain text search (no task filters).
  if (!hasTaskFilter) {
    ${projectStatusFns}
    var projects = flattenedProjects;
    for (var i = 0; i < projects.length && results.length < limit; i++) {
      var p = projects[i];
      if (!args.all && (p.status === Project.Status.Done || projectIsEffectivelyDropped(p))) continue;
      if (p.name.toLowerCase().indexOf(query) !== -1 || (p.note || "").toLowerCase().indexOf(query) !== -1) {
        results.push({ type: "project", id: p.id.primaryKey, name: p.name, note: (p.note || "").substring(0, 200), status: projectEffectiveStatus(p) });
      }
    }

    var folders = flattenedFolders;
    for (var i = 0; i < folders.length && results.length < limit; i++) {
      var f = folders[i];
      if (f.name.toLowerCase().indexOf(query) !== -1) {
        results.push({ type: "folder", id: f.id.primaryKey, name: f.name });
      }
    }

    var tags = flattenedTags;
    for (var i = 0; i < tags.length && results.length < limit; i++) {
      var tg = tags[i];
      if (tg.name.toLowerCase().indexOf(query) !== -1) {
        results.push({ type: "tag", id: tg.id.primaryKey, name: tg.name });
      }
    }
  }

  return JSON.stringify(results.slice(0, limit));
})()`;
}

export function buildDumpDatabaseScript(args: DumpDatabaseArgs = {}): string {
  const argsJson = JSON.stringify(args);
  return `(() => {
  var args = JSON.parse(${JSON.stringify(argsJson)});
  ${serializeTaskFn}
  ${serializeTaskWithChildrenFn}
  ${serializeProjectFn}
  ${serializeFolderFn}
  ${serializeFolderWithChildrenFn}
  ${serializeTagFn}
  ${serializeTagWithChildrenFn}
  ${serializePerspectiveFn}

  var maxDepth = args.maxDepth || 0;
  var includeCompleted = args.includeCompleted || false;

  var hideRecurringDuplicates = args.hideRecurringDuplicates || false;

  // Inbox tasks
  var inboxTasks = inbox.slice();
  if (!includeCompleted) {
    inboxTasks = inboxTasks.filter(function(t) { return t.taskStatus !== Task.Status.Completed && t.taskStatus !== Task.Status.Dropped; });
  }
  if (hideRecurringDuplicates) {
    var now2 = new Date();
    inboxTasks = inboxTasks.filter(function(t) {
      if (!t.repetitionRule) return true;
      return !t.deferDate || t.deferDate <= now2;
    });
  }
  var inboxSerialized = inboxTasks.map(function(t) { return serializeTaskWithChildren(t, 0, maxDepth); });

  // Projects
  var projects = flattenedProjects.slice();
  if (!includeCompleted) {
    projects = projects.filter(function(p) { return p.status !== Project.Status.Done && !projectIsEffectivelyDropped(p); });
  }
  var projectsSerialized = projects.map(serializeProject);

  // Folders (top-level with recursive children)
  var topFolders = Array.from(library).filter(function(x) { return x instanceof Folder; });
  var foldersSerialized = topFolders.map(function(f) { return serializeFolderWithChildren(f, 0, maxDepth); });

  // Tags (top-level with recursive children)
  var topTags = tags.slice();
  var tagsSerialized = topTags.map(function(t) { return serializeTagWithChildren(t, 0, maxDepth); });

  // Perspectives
  var perspectives = Perspective.Custom.all.slice();
  var perspectivesSerialized = perspectives.map(serializePerspective);

  // Summary
  var allTasks = flattenedTasks;
  var available = allTasks.filter(function(t) { return t.taskStatus === Task.Status.Available; });
  // Task.Status is mutually exclusive: a past-due task's status is Overdue, never
  // Available, so intersecting Available with a past dueDate could never match.
  var dueSoon = allTasks.filter(function(t) { return t.taskStatus === Task.Status.DueSoon; });
  var overdue = allTasks.filter(function(t) { return t.taskStatus === Task.Status.Overdue; });
  // Match OmniFocus's Flagged perspective: effectiveFlagged so children of a flagged
  // project count, across every status except Completed/Dropped so flagged
  // Overdue/DueSoon/Blocked/Next tasks aren't silently dropped.
  var flagged = allTasks.filter(function(t) {
    return t.effectiveFlagged
      && t.taskStatus !== Task.Status.Completed
      && t.taskStatus !== Task.Status.Dropped;
  });

  var summary = {
    inboxCount: inbox.filter(function(t) { return t.taskStatus === Task.Status.Available; }).length,
    projectCount: flattenedProjects.filter(function(p) { return projectEffectiveStatus(p) === "active"; }).length,
    tagCount: flattenedTags.length,
    folderCount: flattenedFolders.length,
    availableTaskCount: available.length,
    dueSoonTaskCount: dueSoon.length,
    overdueTaskCount: overdue.length,
    flaggedTaskCount: flagged.length
  };

  return JSON.stringify({
    inbox: inboxSerialized,
    projects: projectsSerialized,
    folders: foldersSerialized,
    tags: tagsSerialized,
    perspectives: perspectivesSerialized,
    summary: summary
  });
})()`;
}

export function buildSaveDatabaseScript(): string {
  return `(() => {
  document.save();
  return JSON.stringify({ saved: true });
})()`;
}
