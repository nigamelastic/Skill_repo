# Archify

Self-contained HTML diagrams: architecture, workflow, sequence, data-flow, and lifecycle. Static by default. Motion only when the user asks for a demo.

## Structure

- `SKILL.md` — authoring path. Read this first. Do not read renderer internals to author a diagram
- `schemas/` — one schema per diagram type, plus `schemas/common.schema.json`
- `examples/` — field shape only, not facts to copy
- `bin/archify.mjs` — `validate` and `deliver`
- `references/` — optional. Open only when the skill names that file
- `LICENSE`, `THIRD_PARTY_NOTICES.md` — MIT. Keep both with every copy
- `metadata.json` — version and source

## Usage

Apply when the user wants a system, infrastructure, workflow, sequence, pipeline, or state diagram, or wants Mermaid turned into the Archify HTML viewer.

Install the whole folder. Commands in `SKILL.md` run `node bin/archify.mjs` from a shell whose working files are the candidate JSON and the output HTML. The binary path is relative to this skill directory.

## Priority

A failed `deliver` is never a success. Do not edit a candidate after a passing final validation. Showcase quality is the default unless the user asks for a dense `standard` map.
