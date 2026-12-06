# Issue tracker: GitHub Issues

The public issue tracker for this repo is GitHub Issues. Use the `gh` CLI for all operations; run it from the repo root so it picks the repo from the git remote.

Issues are open for bug reports. Pull requests are by invitation only.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body-file <file>` (Markdown body). Search first with `gh issue list --search "..." --state all` to avoid duplicates.
- **Read an issue**: `gh issue view <number> --comments`.
- **List issues**: `gh issue list --state open`, plus `--label`, `--assignee` filters as needed. Pass `--limit` when more than the default 30 may match.
- **Comment on an issue**: `gh issue comment <number> --body-file <file>`.
- **Apply / remove labels**: `gh issue edit <number> --add-label <label>` / `--remove-label <label>`.
- **Close**: `gh issue close <number> --comment "..."`. Add `--reason "not planned"` for won't-do.
- **Sub-issues and blocking**: GitHub has no relation commands in `gh issue`. Write `Parent: #<number>` or `Blocked by: #<number>` on its own line in the body, and treat a ticket as unblocked when every listed blocker is closed.

Put agent-specific detail (implementation plans, file lists, repro logs) in a collapsed `<details><summary>Agent notes</summary>` block at the end of the body.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

## When a skill says "publish to the issue tracker"

Create a GitHub issue as in **Create an issue** above.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body.
- **Child ticket**: an issue whose body has `Parent: #<map>`. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: see **Sub-issues and blocking** under Conventions.
- **Frontier query**: `gh issue list --state open --search "\"Parent: #<map>\" in:body"`; drop any with an open blocker or an assignee; lowest number wins.
- **Claim**: `gh issue edit <number> --add-assignee @me`, the session's first write.
- **Resolve**: comment with the answer, then close (see **Close**), then append a context pointer (gist + link) to the map's Decisions-so-far (`gh issue edit <map> --body-file <file>`).

Create a missing `wayfinder:*` label with `gh label create <name>`.
