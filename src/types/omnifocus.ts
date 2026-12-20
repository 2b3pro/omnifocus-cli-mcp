// ─── Serialized JSON types returned from OmniJS scripts ─────────────

/**
 * The full OmniFocus task status. Wider than the `taskStatus` filter argument,
 * which only accepts available/remaining/completed/dropped.
 */
export type TaskStatus =
  | "available"
  | "blocked"
  | "completed"
  | "dropped"
  | "next"
  | "dueSoon"
  | "overdue"
  | "unknown";

export interface TaskJSON {
  id: string;
  name: string;
  note: string;
  url: string;
  flagged: boolean;
  completed: boolean;
  dropped: boolean;
  status: TaskStatus;
  deferDate: string | null;
  dueDate: string | null;
  completionDate: string | null;
  droppedDate: string | null;
  added: string | null;
  modified: string | null;
  plannedDate: string | null;
  effectiveDueDate: string | null;
  effectiveDeferDate: string | null;
  effectivePlannedDate: string | null;
  effectiveFlagged: boolean;
  estimatedMinutes: number | null;
  containingProjectId: string | null;
  containingProjectName: string | null;
  parentTaskId: string | null;
  tags: { id: string; name: string }[];
  hasChildren: boolean;
  sequential: boolean;
  completedByChildren: boolean;
  inInbox: boolean;
  repetitionRule: {
    ruleString: string;
    method: "fixed" | "startAfterCompletion" | "dueAfterCompletion";
  } | null;
}

export interface DropTaskJSON extends TaskJSON {
  /** True when a repeating task moved to its next occurrence and is still open. */
  rolledToNext: boolean;
  /** Says so in words; only present when rolledToNext is true. */
  notice?: string;
}

export interface TaskWithChildrenJSON extends TaskJSON {
  children: TaskWithChildrenJSON[];
}

export interface ProjectJSON {
  id: string;
  name: string;
  note: string;
  url: string;
  /** The project's own status. */
  status: "active" | "onHold" | "done" | "dropped";
  /** "dropped" also for a project hidden by a dropped folder above it. */
  effectiveStatus: "active" | "onHold" | "done" | "dropped";
  effectivelyDropped: boolean;
  flagged: boolean;
  completed: boolean;
  deferDate: string | null;
  dueDate: string | null;
  plannedDate: string | null;
  effectivePlannedDate: string | null;
  completionDate: string | null;
  droppedDate: string | null;
  added: string | null;
  modified: string | null;
  estimatedMinutes: number | null;
  containingFolderId: string | null;
  containingFolderName: string | null;
  tags: { id: string; name: string }[];
  sequential: boolean;
  singleActionList: boolean;
  completedByChildren: boolean;
  taskCount: number;
  remainingTaskCount: number;
  lastReviewDate: string | null;
  nextReviewDate: string | null;
  reviewInterval: { steps: number; unit: string } | null;
}

export interface FolderJSON {
  id: string;
  name: string;
  url: string;
  status: "active" | "dropped";
  parentFolderId: string | null;
  childFolderIds: string[];
  projectIds: string[];
  projectCount: number;
  folderCount: number;
}

export interface FolderWithChildrenJSON extends FolderJSON {
  childFolders: FolderWithChildrenJSON[];
  projects: ProjectJSON[];
}

export interface TagJSON {
  id: string;
  name: string;
  url: string;
  status: "active" | "onHold" | "dropped";
  parentTagId: string | null;
  childTagIds: string[];
  allowsNextAction: boolean;
  availableTaskCount: number;
  remainingTaskCount: number;
}

export interface TagWithChildrenJSON extends TagJSON {
  childTags: TagWithChildrenJSON[];
}

export interface PerspectiveJSON {
  id: string;
  name: string;
}

export interface DatabaseSummaryJSON {
  inboxCount: number;
  projectCount: number;
  tagCount: number;
  folderCount: number;
  availableTaskCount: number;
  dueSoonTaskCount: number;
  overdueTaskCount: number;
  flaggedTaskCount: number;
}

export interface DatabaseDumpJSON {
  inbox: TaskWithChildrenJSON[];
  projects: ProjectJSON[];
  folders: FolderWithChildrenJSON[];
  tags: TagWithChildrenJSON[];
  perspectives: PerspectiveJSON[];
  summary: DatabaseSummaryJSON;
}

// ─── Argument types for script builders ─────────────────────────────

export interface ListTasksArgs {
  completed?: boolean;
  flagged?: boolean;
  available?: boolean;
  inInbox?: boolean;
  projectId?: string;
  projectName?: string;
  /** Task must carry ALL of these tags (intersection). */
  tagNames?: string[];
  /** Task must carry ANY of these tags (union). */
  tagNamesAny?: string[];
  dueAfter?: string;
  dueBefore?: string;
  deferAfter?: string;
  deferBefore?: string;
  plannedAfter?: string;
  plannedBefore?: string;
  search?: string;
  taskStatus?: "available" | "remaining" | "completed" | "dropped";
  limit?: number;
  offset?: number;
}

export interface CreateTaskArgs {
  name: string;
  note?: string;
  flagged?: boolean;
  deferDate?: string;
  dueDate?: string;
  plannedDate?: string;
  estimatedMinutes?: number;
  completedByChildren?: boolean;
  projectId?: string;
  projectName?: string;
  /** Project id-or-name convenience (CLI `--project`); resolved to a project. */
  project?: string;
  tags?: string[];
  /** Single tag convenience (CLI `--tag`); merged with `tags`. */
  tag?: string;
  repetitionRule?: {
    ruleString: string;
    method: "fixed" | "startAfterCompletion" | "dueAfterCompletion";
  };
}

export interface UpdateTaskArgs {
  id: string;
  name?: string;
  note?: string;
  flagged?: boolean;
  deferDate?: string | null;
  dueDate?: string | null;
  plannedDate?: string | null;
  /** Adjust due date relative to its current value, e.g. `+3d`, `-1w`. */
  dueBy?: string;
  /** Adjust defer date relative to its current value, e.g. `+3d`, `-1w`. */
  deferBy?: string;
  estimatedMinutes?: number | null;
  sequential?: boolean;
  completedByChildren?: boolean;
  /** Project id-or-name (CLI `--project`); moves the task to that project. */
  project?: string;
  /** Replace the task's tags entirely with this set. */
  tags?: string[];
  /** Single tag convenience (CLI `--tag`); merged with `tags` (replace mode). */
  tag?: string;
  /** Add these tags to the task's existing tags. */
  addTags?: string[];
  /** Remove these tags from the task. */
  removeTags?: string[];
  repetitionRule?: {
    ruleString: string;
    method: "fixed" | "startAfterCompletion" | "dueAfterCompletion";
  } | null;
}

export interface GetTaskArgs {
  id: string;
  includeChildren?: boolean;
  maxDepth?: number;
}

export interface MoveTasksArgs {
  taskIds: string[];
  projectId?: string;
  projectName?: string;
  parentTaskId?: string;
}

export interface DuplicateTasksArgs {
  taskIds: string[];
  projectId?: string;
  projectName?: string;
}

export interface SetTaskTagsArgs {
  taskId: string;
  tagNames: string[];
  mode: "replace" | "add" | "remove";
}

export interface AddTaskNotificationArgs {
  taskId: string;
  type: "absolute" | "dueRelative";
  absoluteDate?: string;
  relativeOffset?: number;
}

/**
 * When a notification fires. Exactly one field must be set. `beforeDue` /
 * `afterDue` are CLI duration strings ("15m", "1h30m", "2d") that resolve to
 * a signed `relativeOffset` in seconds.
 */
export interface NotificationTimingArgs {
  absoluteDate?: string;
  relativeOffset?: number;
  beforeDue?: string;
  afterDue?: string;
}

export interface UpdateTaskNotificationArgs {
  taskId: string;
  notificationId: string;
  type: "absolute" | "dueRelative";
  absoluteDate?: string;
  relativeOffset?: number;
}

type ProjectStatusName = "active" | "onHold" | "done" | "dropped";

export interface ListProjectsArgs {
  status?: ProjectStatusName | ProjectStatusName[] | null;
  /** Folder id or name (CLI --folder); resolved in the script. */
  folder?: string;
  folderId?: string;
  folderName?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface CreateProjectArgs {
  name: string;
  note?: string;
  folderId?: string;
  folderName?: string;
  /** Folder id-or-name convenience (CLI `--folder`). */
  folder?: string;
  sequential?: boolean;
  singleActionList?: boolean;
  completedByChildren?: boolean;
  deferDate?: string;
  dueDate?: string;
  plannedDate?: string;
  flagged?: boolean;
  tags?: string[];
  /** Single tag convenience (CLI `--tag`); merged with `tags`. */
  tag?: string;
  reviewInterval?: { steps: number; unit: string };
}

export interface UpdateProjectArgs {
  id: string;
  name?: string;
  note?: string;
  status?: "active" | "onHold" | "on-hold" | "done" | "dropped";
  sequential?: boolean;
  singleActionList?: boolean;
  completedByChildren?: boolean;
  deferDate?: string | null;
  dueDate?: string | null;
  plannedDate?: string | null;
  flagged?: boolean;
  /** Replace the project's tags entirely with this set. */
  tags?: string[];
  /** Single tag convenience (CLI `--tag`); merged with `tags` (replace mode). */
  tag?: string;
  reviewInterval?: { steps: number; unit: string };
}

export interface GetProjectTasksArgs {
  projectId: string;
  includeCompleted?: boolean;
}

export interface MoveProjectArgs {
  projectId: string;
  folderId?: string;
  folderName?: string;
  /** Folder id-or-name convenience (CLI `--folder`). Omit to move to root. */
  folder?: string;
}

export interface ReorderTaskArgs {
  taskId: string;
  top?: boolean;
  bottom?: boolean;
  before?: string;
  after?: string;
}

export interface CreateFolderArgs {
  name: string;
  parentFolderId?: string;
  parentFolderName?: string;
}

export interface UpdateFolderArgs {
  id: string;
  name?: string;
  status?: "active" | "dropped";
}

export interface CreateTagArgs {
  name: string;
  parentTagId?: string;
  parentTagName?: string;
  allowsNextAction?: boolean;
  status?: "active" | "onHold" | "dropped";
}

export interface UpdateTagArgs {
  id: string;
  name?: string;
  allowsNextAction?: boolean;
  status?: "active" | "onHold" | "dropped";
}

export interface SearchArgs {
  query?: string;
  limit?: number;
  /** Include completed and dropped tasks (default: excluded). */
  all?: boolean;
  /** Only tasks in this project (name or ID). */
  project?: string;
  /** Only tasks carrying this tag (name or ID). */
  tag?: string;
  /** Only tasks carrying ALL of these tags (name or ID — intersection). */
  tagNames?: string[];
  /** Only tasks carrying ANY of these tags (name or ID — union). */
  tagNamesAny?: string[];
  /** Only flagged tasks. */
  flagged?: boolean;
  /** Only available tasks. */
  available?: boolean;
  /** Only tasks due on/before this ISO date. */
  dueBefore?: string;
  /** Only tasks due on/after this ISO date. */
  dueAfter?: string;
}

export interface BatchCreateTaskItem {
  name: string;
  note?: string;
  flagged?: boolean;
  deferDate?: string;
  dueDate?: string;
  estimatedMinutes?: number;
  completedByChildren?: boolean;
  tags?: string[];
  repetitionRule?: {
    ruleString: string;
    method: "fixed" | "startAfterCompletion" | "dueAfterCompletion";
  };
  children?: BatchCreateTaskItem[];
}

export interface BatchCreateTasksArgs {
  tasks: BatchCreateTaskItem[];
  projectId?: string;
  projectName?: string;
  parentTaskId?: string;
}

export interface BatchDeleteTasksArgs {
  taskIds: string[];
}

export interface BatchCompleteTasksArgs {
  taskIds: string[];
}

export interface DumpDatabaseArgs {
  includeCompleted?: boolean;
  maxDepth?: number;
  hideRecurringDuplicates?: boolean;
}

export interface TaskNotificationJSON {
  id: string;
  kind: "absolute" | "dueRelative" | "unknown";
  absoluteFireDate: string | null;
  relativeFireOffset: number | null;
  nextFireDate: string | null;
  isSnoozed: boolean;
}
