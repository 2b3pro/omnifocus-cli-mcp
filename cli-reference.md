---
title: OmniFocus CLI-MCP Reference
---

# OmniFocus CLI-MCP Reference

Auto-generated from CLI metadata.

## Dates

Every date flag accepts these forms. Anything else is an error (exit 64) and nothing is created or changed, also with `--dry-run`.

| Form | Example | Meaning |
|------|---------|---------|
| Keyword | `today`, `tomorrow`, `yesterday`, `next week` | `next week` is seven days from today |
| Weekday | `friday`, `fri`, `next friday` | The first such day after today; `next friday` means the same as `friday` |
| Offset | `+3d`, `-2w`, `+1m`, `-1y` | Days, weeks, months or years from today |
| Date | `2026-10-01` | That day in local time |
| Timestamp | `2026-10-01T09:30`, `"2026-10-01 09:30"`, `2026-10-01T09:30:00-07:00` | Local time unless an offset or `Z` is given |

A date given without a time of day takes one from the flag:

| Flag | Time |
|------|------|
| `--due`, `--defer`, `--planned` | The default time OmniFocus uses for that field, read from your OmniFocus settings (factory defaults: due 5 p.m., defer midnight, planned 9 a.m.) |
| `--due-before` | End of that day |
| `--due-after` | Start of that day |
| `--on` | Noon, or the current time if the day is today |
| `--at` | End of that day; an offset such as `+2d` keeps the current time of day |

### `of summary`

Show a summary of the database.

### `of list inbox`

List active tasks in the Inbox (pass --all to include completed and dropped).

**Aliases:** `ls i`

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--all`, `-a` (boolean): Include completed and dropped tasks
- `--brief` (boolean): Brief output
- `--full` (boolean): Full output

**Examples:**

```bash
of list inbox
```

```bash
of ls i --limit 10
```

### `of list today`

List tasks due or available today.

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--flagged` (boolean): Include flagged
- `--brief` (boolean): Brief output
- `--full` (boolean): Full output

### `of list flagged`

List active flagged tasks (pass --all to include completed and dropped).

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--all`, `-a` (boolean): Include completed and dropped tasks
- `--brief` (boolean): Brief output
- `--full` (boolean): Full output

### `of list forecast`

List tasks for upcoming days.

**Options:**

- `--days`, `-d` (number): Number of days to show

### `of search`

Search active tasks by name, note, or filters (pass --all to include completed and dropped). Plain text also matches projects, folders and tags; each result has a type.

**Aliases:** `s`

**Arguments:**

- `query` (string): Search query

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--all`, `-a` (boolean): Include completed and dropped tasks and projects
- `--project`, `-p` (string): Filter by project
- `--tag`, `-t` (string): Filter by tag
- `--flagged`, `-f` (boolean): Only flagged tasks
- `--available` (boolean): Only available tasks
- `--due-before` (date): Due before date
- `--due-after` (date): Due after date

### `of list projects`

List all active projects. A project in a dropped folder counts as dropped, as in OmniFocus.

**Aliases:** `ls p`

**Options:**

- `--folder`, `-f` (string): Filter by folder name or ID
- `--limit`, `-l` (number): Maximum results
- `--on-hold` (boolean): Include on-hold projects
- `--all`, `-a` (boolean): Include completed/dropped/on-hold
- `--brief` (boolean): Brief output
- `--full` (boolean): Full output

### `of list folders`

List folder hierarchy.

**Aliases:** `ls f`

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--folder`, `-f` (string): List subfolders within this folder
- `--root-only`, `-r` (boolean): Only show top-level folders
- `--hidden` (boolean): Include hidden folders

### `of list tags`

List all tags.

**Aliases:** `ls t`

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--hidden` (boolean): Include hidden tags

### `of tag tasks`

List tasks carrying tag(s). Comma-separate for multi-tag search.

**Aliases:** `tag list`

**Arguments:**

- `tags` (idOrName): Tag name(s) or ID — comma-separated for multiple

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--all`, `-a` (boolean): Include completed tasks
- `--match`, `-m` (string): Multi-tag mode: any (union) or all (intersection)
- `--full` (boolean): Include full fields (tags, note, project) — needed to tell which tag matched

### `of add`

Add a new task.

**Aliases:** `add t`, `add task`

**Arguments:**

- `name` (string): Task name

**Options:**

- `--project`, `-p` (string): Project name or ID
- `--note`, `-n` (string): Task note
- `--due`, `-d` (date): Due date
- `--defer` (date): Defer date
- `--planned` (date): Planned date (when you intend to work on it)
- `--flagged`, `-f` (boolean): Mark as flagged
- `--tag`, `-t` (string): Primary tag
- `--tags` (string[]): Multiple tags (comma-sep)
- `--estimate`, `-e` (number): Estimated minutes

### `of quick`

Quick add to Inbox.

**Aliases:** `q`

**Arguments:**

- `name` (string): Task name

**Options:**

- `--due`, `-d` (date): Due date
- `--flagged`, `-f` (boolean): Mark as flagged

### `of add batch`

Create projects and tasks from an indented outline via stdin.

**Aliases:** `add b`

**Options:**

- `--folder`, `-f` (string): Add to specific folder
- `--sequential` (boolean): Make all projects sequential

### `of modify`

Update an existing task. Combine any number of flags in one call.

**Aliases:** `mod`

**Arguments:**

- `id` (id): Task ID

**Options:**

- `--name` (string): Set task name
- `--note`, `-n` (string): Set task note
- `--due`, `-d` (date): Set due date
- `--due-by` (string): Adjust due date relatively (+3d, -1w)
- `--clear-due` (boolean): Clear the due date
- `--defer` (date): Set defer date
- `--defer-by` (string): Adjust defer date relatively
- `--clear-defer` (boolean): Clear the defer date
- `--planned` (date): Set planned date
- `--clear-planned` (boolean): Clear the planned date
- `--flag`, `-f` (boolean): Set flagged
- `--unflag` (boolean): Remove flag
- `--tag`, `-t` (string): Replace tags with this single tag
- `--tags` (string[]): Replace all tags (comma-sep)
- `--add-tag` (string[]): Add tags (comma-sep)
- `--remove-tag` (string[]): Remove tags (comma-sep)
- `--project`, `-p` (string): Move to project (name or ID)
- `--estimate`, `-e` (number): Set estimated minutes

**Examples:**

```bash
of modify abc123 --name "New name" --due tomorrow -f
```

```bash
of mod abc123 --tags work,urgent --project Inbox
```

```bash
of mod abc123 --add-tag waiting --remove-tag urgent --due-by +3d
```

### `of flag`

Flag task(s).

**Arguments:**

- `ids...` (id[]): Task IDs

### `of unflag`

Remove flag from task(s).

**Arguments:**

- `ids...` (id[]): Task IDs

### `of notify list`

List the notifications (alarms) on a task.

**Aliases:** `ls`

**Arguments:**

- `taskId` (id): Task ID

**Examples:**

```bash
of notify list abc123
```

### `of notify add`

Add a notification (alarm) to a task: at a fixed time, or relative to its due date.

**Arguments:**

- `taskId` (id): Task ID

**Options:**

- `--at` (date): Fire at a fixed time: 'YYYY-MM-DD HH:MM' (local), ISO 8601 with timezone, or +Nd/+Nw
- `--before-due` (string): Fire this long before the due date (15m, 1h30m, 2d, 1w)
- `--after-due` (string): Fire this long after the due date

**Examples:**

```bash
of notify add abc123 --at "2026-10-05 09:00"
```

```bash
of notify add abc123 --at +2d
```

```bash
of notify add abc123 --before-due 1h30m
```

### `of notify modify`

Change when a notification fires. Switching between a fixed time and a due-relative offset replaces the notification (new ID).

**Aliases:** `mod`

**Arguments:**

- `taskId` (id): Task ID
- `notificationId` (id): Notification ID (from `of notify list`)

**Options:**

- `--at` (date): Fire at a fixed time: 'YYYY-MM-DD HH:MM' (local), ISO 8601 with timezone, or +Nd/+Nw
- `--before-due` (string): Fire this long before the due date (15m, 1h30m, 2d, 1w)
- `--after-due` (string): Fire this long after the due date

**Examples:**

```bash
of notify modify abc123 nOtIf1 --at "2026-10-06 08:30"
```

```bash
of notify mod abc123 nOtIf1 --before-due 2d
```

### `of notify remove`

Remove a notification from a task.

**Aliases:** `rm`

**Arguments:**

- `taskId` (id): Task ID
- `notificationId` (id): Notification ID (from `of notify list`)

### `of complete`

Mark task(s) as complete.

**Aliases:** `done`

**Arguments:**

- `ids...` (id[]): Task IDs

**Options:**

- `--on` (date): Backdate the completion to this date instead of now

### `of drop`

Drop task(s). A repeating task moves to its next occurrence unless --all-occurrences is given.

**Arguments:**

- `ids...` (id[]): Task IDs

**Options:**

- `--all-occurrences` (boolean): Repeating tasks: drop every occurrence and end the series

### `of delete`

Permanently delete task(s).

**Aliases:** `rm`

**Arguments:**

- `ids...` (id[]): Task IDs

### `of reorder`

Reorder a task within its project.

**Arguments:**

- `taskId` (id): Task ID

**Options:**

- `--top` (boolean): Move to first position
- `--bottom` (boolean): Move to last position
- `--before` (string): Move before another task
- `--after` (string): Move after another task

### `of add project`

Create a new project.

**Aliases:** `add p`

**Arguments:**

- `name` (string): Project name

**Options:**

- `--folder`, `-f` (string): Add to specific folder (name or ID)
- `--note`, `-n` (string): Project note
- `--due`, `-d` (date): Due date
- `--defer` (date): Defer date
- `--planned` (date): Planned date (when you intend to work on it)
- `--flagged` (boolean): Mark as flagged
- `--tag`, `-t` (string): Add primary tag
- `--tags` (string[]): Add multiple tags (comma-sep)
- `--sequential` (boolean): Sequential project
- `--parallel` (boolean): Parallel project
- `--single-actions` (boolean): Single action list

### `of project modify`

Modify project properties.

**Aliases:** `proj mod`

**Arguments:**

- `id` (id): Project ID

**Options:**

- `--name` (string): Rename project
- `--note`, `-n` (string): Set project note
- `--due`, `-d` (date): Set due date
- `--defer` (date): Set defer date
- `--clear-due` (boolean): Clear due date
- `--clear-defer` (boolean): Clear defer date
- `--planned` (date): Set planned date
- `--clear-planned` (boolean): Clear planned date
- `--flag`, `-f` (boolean): Flag project
- `--unflag` (boolean): Unflag project
- `--tag`, `-t` (string): Replace tags with this single tag
- `--tags` (string[]): Replace all tags (comma-sep)
- `--status` (string): Set status (active, on-hold, done, dropped)
- `--sequential` (boolean): Set to sequential
- `--parallel` (boolean): Set to parallel

### `of project complete`

Mark project as complete.

**Aliases:** `proj done`

**Arguments:**

- `id` (id): Project ID

### `of project drop`

Mark project as dropped.

**Arguments:**

- `id` (id): Project ID

### `of project hold`

Put project on hold.

**Aliases:** `pause`

**Arguments:**

- `idOrName` (idOrName): Project name or ID

### `of project activate`

Resume an on-hold project.

**Aliases:** `resume`

**Arguments:**

- `idOrName` (idOrName): Project name or ID

### `of project review`

Mark project as reviewed.

**Arguments:**

- `id` (id): Project ID

### `of move`

Move a project to a different folder.

**Arguments:**

- `projectId` (id): Project ID

**Options:**

- `--folder`, `-f` (string): Target folder (omit for root)

### `of folder add`

Create a new folder.

**Aliases:** `folder create`

**Arguments:**

- `name` (string): Folder name

**Options:**

- `--parent`, `-p` (string): Parent folder ID

### `of folder modify`

Modify an existing folder.

**Aliases:** `folder mod`

**Arguments:**

- `id` (id): Folder ID

**Options:**

- `--name` (string): Rename folder
- `--hidden` (boolean): Hide (drop) folder
- `--visible` (boolean): Show (activate) folder

### `of tag add`

Create a new tag.

**Aliases:** `tag create`

**Arguments:**

- `name` (string): Tag name

**Options:**

- `--parent`, `-p` (string): Parent tag ID
- `--no-next-action` (boolean): Disable next action

### `of tag modify`

Modify an existing tag.

**Aliases:** `tag mod`

**Arguments:**

- `id` (id): Tag ID

**Options:**

- `--name` (string): Rename tag
- `--hidden` (boolean): Hide (drop) tag
- `--visible` (boolean): Show (activate) tag
- `--allows-next` (boolean): Enable next action
- `--no-allows-next` (boolean): Disable next action

### `of tag delete`

Delete a tag.

**Aliases:** `tag rm`

**Arguments:**

- `id` (id): Tag ID

### `of sync`

Trigger an OmniFocus sync — push local changes to OmniSync, pull changes from other devices.

### `of review`

List projects due for review.

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--all`, `-a` (boolean): Include all active projects

### `of get task`

Get detailed information about a task.

**Aliases:** `get t`

**Arguments:**

- `id` (id): Task ID

### `of get project`

Get detailed information about a project.

**Aliases:** `get p`

**Arguments:**

- `idOrName` (idOrName): Project name or ID

### `of get project-tasks`

List tasks in a project.

**Aliases:** `get pt`

**Arguments:**

- `projectId` (id): Project ID

**Options:**

- `--limit`, `-l` (number): Maximum results
- `--all`, `-a` (boolean): Include completed tasks

### `of perspectives`

List custom perspectives. Built-in perspectives (Inbox, Forecast, Flagged, Review, ...) are not exposed by the OmniFocus API.

**Aliases:** `persp`

### `of qe`

Open Quick Entry panel.

**Aliases:** `quick-entry`

**Arguments:**

- `name` (string): Task name

**Options:**

- `--note`, `-n` (string): Task note
- `--due`, `-d` (date): Due date
- `--defer` (date): Defer date
- `--flagged`, `-f` (boolean): Mark as flagged
- `--save` (boolean): Auto-save the task

---

## Support

If this project helps you manage OmniFocus from your terminal or build cool agents, consider buying me a coffee! It helps keep the updates coming.

<a href="https://paypal.me/2b3/5">
  <img src="https://img.shields.io/badge/Donate-PayPal-blue.svg" alt="Donate with PayPal" />
</a>

**[https://paypal.me/2b3/5](https://paypal.me/2b3/5)**

---

## License

MIT License - Created by [Ian Shen](https://github.com/2b3pro).
