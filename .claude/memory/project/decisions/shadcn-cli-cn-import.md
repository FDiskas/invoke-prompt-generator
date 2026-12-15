---
name: shadcn-cli-cn-import
description: Gotcha - shadcn CLI may install the npm package "cn" and import cn from "cn"; fix imports to @/lib/utils
keywords: [shadcn, cli, cn, utils, imports, gotcha]
updated: 2026-12-14
---

### Rule / Fact
After `bunx shadcn add <component>`, check new files in `src/components/ui/` for `import { cn } from "cn"`. Change it to `import { cn } from "@/lib/utils"` and run `bun remove cn` if it was added to package.json.

### Why
The CLI added an unrelated `cn` npm package once. The wrong import builds but gives a different function.

### How to apply
- The CLI also adds `cn` to package.json and writes files without semicolons: `bun remove cn`, then run prettier on the new file.
- The CLI asks "overwrite button.tsx?" and stops a non-interactive run; pipe `printf 'n\n' |` into it.
