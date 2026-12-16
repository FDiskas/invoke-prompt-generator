---
name: biome-lint
description: Biome is used for lint only (bun run lint); its formatter config does not match the code style, so do not run biome format/check --write
keywords: [biome, lint, format, quotes, tailwind sort, bunx]
source: user request 2026-12-15 ("use biome", "add package script for biome")
updated: 2026-12-15
---

### Rule / Fact
- `bun run lint` = `biome lint`, `bun run lint:fix` = `biome lint --write`; `@biomejs/biome` is a pinned devDependency.
- Do not run `biome format --write` or `biome check --write`: `biome.json` asks for single quotes and 120 columns, but the code uses double quotes and ~80 columns; it would rewrite every file.
- `bunx biome` resolves an unrelated npm package named `biome`; use the script or `bunx @biomejs/biome`.

### Why
- The repo had older lint errors (console in build.ts, useImportType in shadcn files, Tailwind order); new code must add none.

### How to apply
- Lint only the files you change: `bunx @biomejs/biome lint <files>` must report no findings.
