# OmniFocus CLI-MCP

[![npm version](https://img.shields.io/npm/v/omnifocus-mcp-server.svg)](https://www.npmjs.com/package/omnifocus-mcp-server)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

> ✔️ Turn prompts into projects.

Feature-complete [Model Context Protocol](https://modelcontextprotocol.io/) server and powerful CLI for [OmniFocus](https://www.omnigroup.com/omnifocus). Full read/write access to tasks, projects, folders, tags, and perspectives — 52 tools, 7 resources, and 4 prompts.

Uses [Omni Automation](https://omni-automation.com/) (OmniJS) under the hood, executing scripts via JXA and `osascript`. This is why macOS is required.

![Demo](assets/demo.gif)

## Table of Contents

- [Examples](#examples)
- [Install](#install)
- [New in this Fork](#-new-in-this-fork-cli-mcp)
- [Requirements](#requirements)
- [CLI vs. MCP Server](#cli-vs-mcp-server)
- [Security](#security)
- [CLI](#cli)
- [Tools](#tools)
- [Resources](#resources)
- [Prompts](#prompts)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Attribution](#attribution)
- [License](#license)

## CLI

The package includes a powerful CLI tool `of` for direct interaction with OmniFocus from your terminal.

### Installation

If you've installed the package globally, the `of` command should be available:

```bash
npm install -g omnifocus-mcp-server
```

Or link it from source:

```bash
npm link
```

### Usage

```bash
of --help
```

#### Common Commands

- **List Inbox:** `of list inbox` (alias: `of ls i`)
- **Add Task:** `of add "Buy milk" --due today --planned +2d --flagged`
- **Modify Task:** `of modify <id> --tags work,urgent --due tomorrow -f` (combine any number of flags; also `--add-tag`/`--remove-tag`, `--due-by +3d`, `--clear-due`, `--project`)
- **Complete Task:** `of complete <id>` (alias: `of done <id>`; `--on -2d` backdates the completion)
- **Drop Task:** `of drop <id>` (a repeating task moves to its next occurrence and the output says so; `--all-occurrences` ends the series)
- **Tasks by Tag:** `of tag tasks NOVA` — or multiple in one call: `of tag tasks "NOVA,HITL"` (union by default; `--match all` for intersection, `--full` to include each task's tags)
- **Notifications:** `of notify add <taskId> --at "2026-10-05 09:00"` or `--before-due 1h30m`; `of notify list <taskId>`; `of notify modify <taskId> <notificationId> --before-due 2d`; `of notify remove <taskId> <notificationId>`
- **Search:** `of search "report"` — or filter: `of search --tag waiting --project "Q3 Launch" --flagged` (active only by default; pass `--all` to include completed/dropped; each result carries its `type`, and tasks and projects their `status`)
- **Projects:** `of list projects` (active only by default; `--on-hold` adds on-hold, `--all` includes everything; `-f <folder>` filters by folder name or ID)
- **Flagged:** `of list flagged` (active only by default; pass `--all` to include completed/dropped)
- **Today:** `of list today`
- **Sync:** `of sync` — pushes local changes to OmniSync and pulls from your other devices

#### Global Flags

- `--json`: Output as raw JSON (useful for `jq`)
- `--pretty`: Pretty-print JSON output
- `-q, --quiet`: Output only IDs (useful for piping: `of ls i -q | xargs of complete`)
- `--dry-run`: Preview changes without executing them
- `--no-preflight`: Skip the OmniFocus running check before executing

### Natural Dates

Date flags accept `today`, `tomorrow`, `yesterday`, `next week`, a weekday (`friday`, `fri`), an offset (`+3d`, `-2w`, `+1m`, `-1y`), `YYYY-MM-DD`, and a timestamp (`YYYY-MM-DDTHH:MM`). Any other form is an error.

A date given without a time takes the default time OmniFocus uses for that field, read from your OmniFocus settings: `--due tomorrow` is due at your default due time, not at midnight. See [cli-reference.md](cli-reference.md#dates) for the full rules.

### Batch Add

You can create complex hierarchies from an indented outline via stdin:

```bash
cat <<EOF | of add batch
- Project Name
  - Task 1 #tag1 due:tomorrow
  - Task 2 #tag2 defer:+2d
EOF
```

## Examples

> "Create a project called 'Q3 Launch' in my Work folder with subtasks for design review, copy writing, and QA — all due next Friday, assigned sequentially."

> "What's overdue? Flag anything due this week that isn't flagged yet."

> "Move all tasks tagged 'waiting' in the 'Website Redesign' project to a new 'Blocked' project."

> "Run my weekly review — go through stale projects, process inbox, and summarize what needs attention."

> "How many tasks do I have tagged 'errand'? List the ones that are available."

## Install

### Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "omnifocus": {
      "command": "npx",
      "args": ["-y", "omnifocus-mcp-server"]
    }
  }
}
```

### Claude Code

```bash
claude mcp add omnifocus -- npx -y omnifocus-mcp-server
```

Or add to `.claude/settings.json`:

```json
{
  "mcpServers": {
    "omnifocus": {
      "command": "npx",
      "args": ["-y", "omnifocus-mcp-server"]
    }
  }
}
```

<details>
<summary><strong>Cursor</strong></summary>

Add to `.cursor/mcp.json` in your project or `~/.cursor/mcp.json` globally:

```json
{
  "mcpServers": {
    "omnifocus": {
      "command": "npx",
      "args": ["-y", "omnifocus-mcp-server"]
    }
  }
}
```

</details>

<details>
<summary><strong>Windsurf</strong></summary>

Add to `~/.codeium/windsurf/mcp_config.json`:

```json
{
  "mcpServers": {
    "omnifocus": {
      "command": "npx",
      "args": ["-y", "omnifocus-mcp-server"]
    }
  }
}
```

</details>

<details>
<summary><strong>Codex CLI</strong></summary>

Add to `~/.codex/config.toml`:

```toml
[mcp_servers.omnifocus]
command = "npx"
args = ["-y", "omnifocus-mcp-server"]
```

</details>

<details>
<summary><strong>Gemini CLI</strong></summary>

Add to `~/.gemini/settings.json`:

```json
{
  "mcpServers": {
    "omnifocus": {
      "command": "npx",
      "args": ["-y", "omnifocus-mcp-server"]
    }
  }
}
```

</details>

### 🚀 New in this Fork (CLI-MCP)

This fork expands the original MCP server into a comprehensive toolkit for OmniFocus power users:

- **Full CLI Layer (`of`):** Direct terminal access with functional parity to the original `omnifocus-cli`.
- **Indented Outline Support:** Batch-create complex project/task hierarchies from simple indented text via `of add batch`.
- **Natural Date Parsing:** Support for `+3d`, `next week`, `tomorrow`, etc., directly in the terminal.
- **Expanded Client API:** New support for full database sync, Forecast views, and the macOS Quick Entry panel.
- **Dropped Folders Respected:** A project inside a dropped folder is treated as dropped, as OmniFocus itself does: it leaves active and on-hold lists, the review queue, search and summary counts. Each project reports its own `status` plus `effectiveStatus` and `effectivelyDropped`. (After upstream PR #1 by agentheath.)
- **MCP Tool Annotations:** Every tool declares `readOnlyHint`, `destructiveHint` and `openWorldHint`, so a client can approve reads freely and warn before permanent deletes. (After upstream PR #3 by ahawkins318.)
- **Sync from MCP:** A `sync_database` tool, and a `sync` option on the three batch tools, so an AI client can push its changes to your other devices when it finishes. If the batch succeeds and only the sync fails, the batch results are still returned with a note. (After upstream.)
- **Sync That Syncs:** `of sync` and `sync_database` now address the sync command to the document. The bare application command returned success without syncing on OmniFocus 4.10.
- **Unified `query_omnifocus` Tool:** A single MCP read tool for tasks or projects with composable filters, plus `summary` (counts only) and `fields` (projection) modes to keep AI context small.
- **Rich MCP Resources:** Read `inbox`, `today`, `flagged`, plus `project/{idOrName}` and `perspective/{name}` templates directly — no tool call required — and server-level usage instructions for AI clients.
- **Multi-Flag Editing & Filtered Search:** `of modify` applies any combination of fields in one call (tags replace/add/remove, relative/clear dates, project move); `of search` supports project/tag/flagged/available/due filters.
- **Multi-Tag Task Search:** `of tag tasks "a,b"` returns tasks across several tags in one call — union by default (`--match any`) or intersection (`--match all`). The same semantics are available to AI clients via `tagNames` (intersection) and `tagNamesAny` (union) on `query_omnifocus`, `list_tasks`, `get_task_count`, and `search`.
- **Codegen Toolchain:** A metadata-driven architecture that ensures the CLI, MCP, and documentation always stay in sync, with a real drift check (`npm run codegen:check`).
- **Agent-Optimized Docs:** Auto-generated `cli-reference-llm.md` specifically designed for token-efficient AI consumption.
- **Planned Dates:** OmniFocus's planned date (when you intend to work on something, independent of due and defer) is readable and writable on tasks and projects — `of add --planned +2d`, `of modify --clear-planned`, and `plannedAfter`/`plannedBefore` filters for AI clients.
- **Notifications from the CLI:** `of notify add|list|modify|remove` manages a task's alarms, either at a fixed time (`--at`) or relative to its due date (`--before-due` / `--after-due`). Modifying keeps the notification's ID unless you switch between the two kinds, which replaces it.
- **Backdated Completions:** `of complete <id> --on -2d` (MCP: `completionDate`) logs work that finished earlier, instead of always stamping now.
- **Inheritance-Aware Filters:** Due, defer, planned, and flagged filters key off the `effective*` properties, so a task inheriting its project's date or flag surfaces the way it does in OmniFocus's own perspectives.
- **Status-Accurate Counts:** `get_database_summary` and `dump_database` derive due-soon/overdue from `Task.Status` and flagged from `effectiveFlagged`, so inherited and non-Available tasks are counted the way OmniFocus's own perspectives count them.
- **Fast O(1) Lookups & Lightweight Preflight:** Entity lookups by ID use OmniFocus's native `byIdentifier()` API instead of scanning `flattenedTasks`/`flattenedProjects`, and CLI preflight checks `Application("OmniFocus").running()` via JXA instead of issuing a second `evaluateJavascript` round-trip.
- **Safe Live Test Harness:** Integration tests create prefix-tagged items and clean up after themselves, with a standalone orphan sweep (`npm run test:integration:cleanup`).

## Requirements

- macOS (OmniFocus is macOS-only)
- OmniFocus 4 (or OmniFocus 3 with Omni Automation support)
- Node.js >= 18
- Automation permission granted in System Settings > Privacy & Security > Automation

## CLI vs. MCP Server

While both the CLI (`of`) and the MCP server share the same core `OmniFocusClient` and TypeScript foundation, they are optimized for different workflows:

- **CLI (`of`):** A power-user layer for macOS. It currently offers a larger surface area than the MCP server, including specialized features like natural date parsing (`+3d`, `next week`), indented outline batching, variadic target selection, and direct access to macOS-only features like the Quick Entry panel (`of qe`). Database sync is available in both (`of sync` and the `sync_database` tool).
- **MCP Server:** Designed for general-purpose AI reasoning. It exposes a standardized set of tools for AI models (like Claude or Gemini) to interact with your database using structured JSON. It prioritizes cross-platform AI compatibility and stable tool definitions.

The CLI is currently the authoritative layer for advanced macOS scripting and terminal-based task management.

## Tools

### Tasks (23)

| Tool | Description |
|------|-------------|
| `list_tasks` | List tasks with filters for status, flags, tags, projects, date ranges (due/defer/planned), and text search. Date and flag filters match the *effective* values, so tasks inheriting a project's date or flag are included. Tag filters: `tagNames` (all must match — intersection) and `tagNamesAny` (any must match — union) |
| `get_task` | Get task details by ID, optionally including subtask hierarchy |
| `create_task` | Create a task in inbox or a project, with tags, dates (due/defer/planned), and recurrence |
| `update_task` | Update task properties (name, note, due/defer/planned dates, flags, recurrence) |
| `complete_task` | Mark a task as completed; pass `completionDate` to backdate it |
| `uncomplete_task` | Re-open a completed task |
| `drop_task` | Mark a task as dropped (cancelled). A repeating task moves to its next occurrence and stays open (`rolledToNext: true`) unless `allOccurrences` is set |
| `delete_task` | Permanently delete a task |
| `move_tasks` | Move tasks to a different project, parent task, or inbox |
| `duplicate_tasks` | Duplicate tasks, optionally into a different project |
| `set_task_tags` | Set, add, or remove tags on a task |
| `add_task_notification` | Add an absolute or due-relative notification |
| `remove_task_notification` | Remove a notification from a task |
| `list_task_notifications` | List all notifications on a task |
| `append_task_note` | Append text to a task's note |
| `get_inbox_tasks` | Get all inbox tasks |
| `get_flagged_tasks` | Get all available flagged tasks |
| `get_today_completed_tasks` | Get tasks completed today |
| `get_task_count` | Count tasks matching filters (incl. `tagNames`/`tagNamesAny`) — use instead of `list_tasks` when you only need a number, not the full task data |
| `convert_task_to_project` | Convert a task into a project, preserving subtasks |
| `batch_create_tasks` | Create multiple tasks at once with subtask hierarchies. Pass `sync: true` to sync afterwards |
| `batch_complete_tasks` | Complete multiple tasks at once. Pass `sync: true` to sync afterwards |
| `batch_delete_tasks` | Delete multiple tasks at once. Pass `sync: true` to sync afterwards |

### Projects (11)

| Tool | Description |
|------|-------------|
| `list_projects` | List projects with filters for status, folder, and text search |
| `get_project` | Get project details by ID or name |
| `create_project` | Create a project with folder, sequential, SAL, tags, and review options |
| `update_project` | Update project properties |
| `complete_project` | Mark a project as done |
| `drop_project` | Mark a project as dropped (cancelled) |
| `move_project` | Move a project to a different folder |
| `delete_project` | Permanently delete a project |
| `get_project_tasks` | Get all tasks in a project |
| `get_review_queue` | Get projects due for review |
| `mark_reviewed` | Mark a project as reviewed |

### Folders (5)

| Tool | Description |
|------|-------------|
| `list_folders` | List all folders |
| `get_folder` | Get folder details including child folders and projects |
| `create_folder` | Create a folder (supports nesting) |
| `update_folder` | Update folder name or status |
| `delete_folder` | Permanently delete a folder |

### Tags (5)

| Tool | Description |
|------|-------------|
| `list_tags` | List all tags |
| `get_tag` | Get tag details including child tags |
| `create_tag` | Create a tag (supports nesting and allowsNextAction) |
| `update_tag` | Update tag properties |
| `delete_tag` | Permanently delete a tag |

### Perspectives (2)

| Tool | Description |
|------|-------------|
| `list_perspectives` | List custom perspectives (built-in perspectives are not exposed by the OmniFocus API — use the dedicated tools instead) |
| `get_perspective_tasks` | Get tasks shown in a specific perspective |

### Database & Query (5)

| Tool | Description |
|------|-------------|
| `query_omnifocus` | Unified read query for tasks or projects with composable filters (incl. `tagNames`/`tagNamesAny`); supports `summary` (count only) and `fields` (projection) to minimize context. Prefer over `dump_database` for targeted lookups |
| `get_database_summary` | Get counts of inbox items, projects, tags, folders, and task statistics |
| `search` | Search across all items (tasks, projects, folders, tags) by name or note. Add task filters — `project`, `tag`, `tagNames`/`tagNamesAny`, `flagged`, `available`, due range — to restrict to matching tasks (query optional when filtering). Completed and dropped tasks are left out unless `all` is set; each task carries its `status` |
| `dump_database` | Dump the entire database in a single call |
| `save_database` | Explicitly save the database to disk |
| `sync_database` | Trigger a sync: push local changes to the sync server and pull changes from other devices. Call once at the end of a session that changed data |

## Resources

Resources let an AI client read common views without a tool call. The last two are URI templates with name completion.

| URI | Description |
|-----|-------------|
| `omnifocus://inbox` | Current inbox tasks |
| `omnifocus://today` | Tasks due today or overdue (not completed) |
| `omnifocus://flagged` | All flagged tasks |
| `omnifocus://database/summary` | Database summary with counts |
| `omnifocus://perspectives` | List of custom perspectives |
| `omnifocus://project/{idOrName}` | A project and its tasks (by name or ID) |
| `omnifocus://perspective/{name}` | Tasks visible in a named perspective |

## Prompts

| Prompt | Description |
|--------|-------------|
| `weekly-review` | Walk through your GTD weekly review: check projects due for review, process leftover inbox items, reassess flagged tasks, and get a structured summary. Marks projects as reviewed when done. |
| `inbox-processing` | Process inbox items one-by-one using GTD methodology — delete non-actionable items, do anything under 2 minutes, and organize the rest into projects with tags and dates. |
| `daily-planning` | Build a prioritized plan for today based on due dates, flagged items, and what you've already completed. Surfaces overdue tasks and estimates your workload. |
| `project-planning` | Turn a project (by name or ID) into a sequenced, actionable work breakdown with effort estimates and risks, then apply it after your approval. Plans hypothetically with a create prompt if the project doesn't exist yet. |

## Troubleshooting

### "Not authorized" or no response from OmniFocus

Make sure Automation permissions are granted. Go to **System Settings > Privacy & Security > Automation** and ensure your terminal app (Terminal, iTerm, etc.) is allowed to control OmniFocus.

### Changes not taking effect after rebuild

If you're developing locally, multiple MCP server processes may be running (from Claude Desktop, Claude Code, etc.). Kill them all and restart:

```bash
pkill -f "omnifocus-mcp-server"
# or if running from source:
pkill -f "omnifocus/mcp/dist/index.js"
```

### Stale `npx` cache

If `npx` is running an old version, clear the cache:

```bash
npx clear-npx-cache
# then re-run your MCP client
```

### OmniFocus 3 compatibility

OmniFocus 3 works if Omni Automation is enabled. Go to **OmniFocus > Preferences > General** and check "Omni Automation". Some features (like certain perspective types) may behave differently.

### Tool calls are slow

Each tool call runs an `osascript` process to communicate with OmniFocus. This typically takes 200-500ms per call. Batch tools (`batch_create_tasks`, `batch_complete_tasks`, `batch_delete_tasks`) are much faster for bulk operations than calling individual tools in a loop.

## Development

```bash
npm install
npm run build         # Compile TypeScript (runs codegen first)
npm run dev           # Run with tsx (hot reload)
npm test              # Run unit tests
npm run test:watch    # Watch mode
npm run codegen       # Regenerate CLI commands + reference docs from cli-metadata.ts
npm run codegen:check # Fail if generated files drift from the metadata
```

The CLI command layer and `cli-reference*.md` are generated from `scripts/codegen/cli-metadata.ts` — edit the metadata, not the generated files, then run `npm run codegen`.

### Integration Tests

Tests against a real OmniFocus instance. Created items are prefixed with `TEST:` and torn down automatically (children before parents):

```bash
OMNIFOCUS_LIVE=1 npm run test:integration
npm run test:integration:cleanup   # sweep orphaned TEST: items if a run was interrupted
```

### Contributing

PRs welcome. Please run `npm test` before submitting and include tests for new tools.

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

## Attribution

This project is a fork of the original [OmniFocus MCP Server](https://github.com/IllyaStarikov/omnifocus-mcp) by **Illya Starikov**. 

The **CLI-MCP** expansion was implemented by **Ian Shen**, introducing the command-line layer, codegen toolchain, and advanced macOS-native features.
