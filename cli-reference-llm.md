---
title: OmniFocus CLI-MCP LLM Reference
format: compact
---

# of CLI-MCP (OmniFocus 4 macOS)

## Global Opts
`--json` `--pretty` `-q/--quiet` `--dry-run` `--no-preflight` `-l/--limit N`

## Dates
`today` `tomorrow` `yesterday` `next week` `friday`/`fri` `+3d` `-2w` `+1m` `YYYY-MM-DD` `YYYY-MM-DDTHH:MM`
No time given: due/defer/planned take your OmniFocus default time for that field; `--due-before` runs to the end of the day, `--due-after` starts it; `--on` is noon (now if today). A weekday is the first such day after today. Any other form is an error (exit 64), also with `--dry-run`.

---

### `of summary`

### `of list inbox`
ALIAS: `ls i`
FLAGS: --limit|-l, --all|-a, --brief, --full

### `of list today`
FLAGS: --limit|-l, --flagged, --brief, --full

### `of list flagged`
FLAGS: --limit|-l, --all|-a, --brief, --full

### `of list forecast`
FLAGS: --days|-d

### `of search`
ALIAS: `s`
ARGS: query
FLAGS: --limit|-l, --all|-a, --project|-p, --tag|-t, --flagged|-f, --available, --due-before, --due-after

### `of list projects`
ALIAS: `ls p`
FLAGS: --folder|-f, --limit|-l, --on-hold, --all|-a, --brief, --full

### `of list folders`
ALIAS: `ls f`
FLAGS: --limit|-l, --folder|-f, --root-only|-r, --hidden

### `of list tags`
ALIAS: `ls t`
FLAGS: --limit|-l, --hidden

### `of tag tasks`
ALIAS: `tag list`
ARGS: tags!
FLAGS: --limit|-l, --all|-a, --match|-m, --full

### `of add`
ALIAS: `add t`, `add task`
ARGS: name!
FLAGS: --project|-p, --note|-n, --due|-d, --defer, --planned, --flagged|-f, --tag|-t, --tags, --estimate|-e

### `of quick`
ALIAS: `q`
ARGS: name!
FLAGS: --due|-d, --flagged|-f

### `of add batch`
ALIAS: `add b`
FLAGS: --folder|-f, --sequential

### `of modify`
ALIAS: `mod`
ARGS: id!
FLAGS: --name, --note|-n, --due|-d, --due-by, --clear-due, --defer, --defer-by, --clear-defer, --planned, --clear-planned, --flag|-f, --unflag, --tag|-t, --tags, --add-tag, --remove-tag, --project|-p, --estimate|-e

### `of flag`
ARGS: ids...!

### `of unflag`
ARGS: ids...!

### `of notify list`
ALIAS: `ls`
ARGS: taskId!

### `of notify add`
ARGS: taskId!
FLAGS: --at, --before-due, --after-due

### `of notify modify`
ALIAS: `mod`
ARGS: taskId!, notificationId!
FLAGS: --at, --before-due, --after-due

### `of notify remove`
ALIAS: `rm`
ARGS: taskId!, notificationId!

### `of complete`
ALIAS: `done`
ARGS: ids...!
FLAGS: --on

### `of drop`
ARGS: ids...!
FLAGS: --all-occurrences

### `of delete`
ALIAS: `rm`
ARGS: ids...!

### `of reorder`
ARGS: taskId!
FLAGS: --top, --bottom, --before, --after

### `of add project`
ALIAS: `add p`
ARGS: name!
FLAGS: --folder|-f, --note|-n, --due|-d, --defer, --planned, --flagged, --tag|-t, --tags, --sequential, --parallel, --single-actions

### `of project modify`
ALIAS: `proj mod`
ARGS: id!
FLAGS: --name, --note|-n, --due|-d, --defer, --clear-due, --clear-defer, --planned, --clear-planned, --flag|-f, --unflag, --tag|-t, --tags, --status, --sequential, --parallel

### `of project complete`
ALIAS: `proj done`
ARGS: id!

### `of project drop`
ARGS: id!

### `of project hold`
ALIAS: `pause`
ARGS: idOrName!

### `of project activate`
ALIAS: `resume`
ARGS: idOrName!

### `of project review`
ARGS: id!

### `of move`
ARGS: projectId!
FLAGS: --folder|-f

### `of folder add`
ALIAS: `folder create`
ARGS: name!
FLAGS: --parent|-p

### `of folder modify`
ALIAS: `folder mod`
ARGS: id!
FLAGS: --name, --hidden, --visible

### `of tag add`
ALIAS: `tag create`
ARGS: name!
FLAGS: --parent|-p, --no-next-action

### `of tag modify`
ALIAS: `tag mod`
ARGS: id!
FLAGS: --name, --hidden, --visible, --allows-next, --no-allows-next

### `of tag delete`
ALIAS: `tag rm`
ARGS: id!

### `of sync`

### `of review`
FLAGS: --limit|-l, --all|-a

### `of get task`
ALIAS: `get t`
ARGS: id!

### `of get project`
ALIAS: `get p`
ARGS: idOrName!

### `of get project-tasks`
ALIAS: `get pt`
ARGS: projectId!
FLAGS: --limit|-l, --all|-a

### `of perspectives`
ALIAS: `persp`

### `of qe`
ALIAS: `quick-entry`
ARGS: name
FLAGS: --note|-n, --due|-d, --defer, --flagged|-f, --save

