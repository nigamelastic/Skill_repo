# Hallmark

Design skill for new websites and pages. Use it when the user asks to build or design something new, or names Hallmark. Do not apply it to an existing design unless the user names Hallmark, as in `/hallmark redesign <path>`.

## Structure

- `SKILL.md` — the Floor, the flow, and when to open a reference
- `references/` — genres, themes, gates, and layout. Load only the file the skill names
- `scripts/sloplint.mjs` — required check when Node is available
- `LICENSE` — MIT. Keep it with every copy
- `metadata.json` — version and abstract

## Usage

Install the whole folder under `~/.agents/skills/hallmark` or `~/.cursor/skills/hallmark`. Scripts resolve from that directory:

```bash
node <skill-dir>/scripts/sloplint.mjs <output> --render
```

Fix every `FAIL`. Fix or waive every `REFLEX`.

## Priority

The Floor in `SKILL.md` is **CRITICAL**. None of those rules are waivable.
