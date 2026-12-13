# AGENTS.md

## Agent skills

### Issue tracker

The public tracker is GitHub Issues, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

The owner also plans work privately in Linear: project Hermit.tt (`P-GEM-3`, team `GEM`). When the owner names a Linear issue (e.g. `GEM-42`), read it with the `linear` MCP server, never `linear-loadster`, which points at a different workspace. Apart from this file, do not copy Linear ids or addresses into code, docs or other public files.

### Triage labels

Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Releases

Versions, changelog entries and the release steps. See `docs/releasing.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
