# Issue tracker: Linear

Issues and specs for this repo live in Linear, in the **Hermit.tt** project (`P-GEM-3`) of team **Gembag** (`GEM`), workspace `gembag`.

Project URL: https://linear.app/gembag/project/hermittt-7357d538d93c

Use the `linear` MCP server (configured in `.mcp.json`) for all operations. Do not use the `linear-loadster` server: it points at a different workspace.

## Conventions

- **Scope**: every issue this repo creates gets `team: "GEM"` and `project: "P-GEM-3"`. Every query filters by `project: "P-GEM-3"`.
- **Create an issue**: `save_issue` with `team`, `project`, `title`, `description` (Markdown, real newlines). Check `list_issues` with `query` first to avoid duplicates.
- **Read an issue**: `get_issue` with the identifier (e.g. `GEM-42`). `get_issue` omits the discussion, so also call `list_comments`.
- **List issues**: `list_issues` with `project: "P-GEM-3"`, plus `label`, `state`, `assignee` filters as needed. Follow `cursor` while `hasNextPage` is true.
- **Make an issue a sub-issue of a parent**: `save_issue` with `parentId: "<parent identifier>"`.
- **Blocking**: Linear's native relations. `save_issue` with `blockedBy: [...]` on the child (or `blocks: [...]` on the blocker). A ticket is unblocked when every blocker is in a completed or canceled state.
- **Count open blockers**: read the issue's relations with `get_issue` and count blockers whose status type is not `completed` or `canceled`.
- **Comment on an issue**: `save_comment` with the issue identifier and body.
- **Apply / remove labels**: `save_issue` with `addLabels` / `removeLabels`. Never pass `labels` for an incremental change: it replaces the full label set.
- **Close**: post the explanation with `save_comment`, then `save_issue` with `state: "Done"` (or `state: "Canceled"` for won't-do). Check `list_issue_statuses` for team `GEM` if unsure of the names.

Statuses and labels belong to team `GEM`. Check `list_issue_statuses` / `list_issue_labels` for that team before setting unfamiliar values.

Put agent-specific detail (implementation plans, file lists, repro logs) in a collapsible `+++ Agent notes` section at the end of the description.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

## When a skill says "publish to the issue tracker"

Create a Linear issue in project `P-GEM-3`, team `GEM`.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body.
- **Child ticket**: a sub-issue of the map (`parentId`). Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: see **Blocking** under Conventions.
- **Frontier query**: `list_issues` with `parentId: "<map>"`, open states only; drop any with an open blocker or an assignee; first in map order wins.
- **Claim**: `save_issue` with `assignee: "me"`, the session's first write.
- **Resolve**: `save_comment` with the answer, then close (see **Close**), then append a context pointer (gist + link) to the map's Decisions-so-far (`save_issue` with `patch`).

All `wayfinder:*` labels already exist in team `GEM`.
