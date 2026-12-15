---
name: shadcn-first-ui
description: Build every UI part from shadcn/ui components (Alert, Badge, Button, Select…); add a missing one with the CLI, no hand-made look-alikes
keywords: [shadcn, ui, components, alert, badge, error message, status, lucide, design]
source: user requests 2026-12-15 ("viskam stenkis naudot shadcn elementus"; UX review of settings, catalog, editor)
updated: 2026-12-15
---

### Rule / Fact
Use shadcn/ui components for all UI. Status, error and warning messages use `Alert` (`variant="destructive"` for errors) with a lucide icon (`CircleAlertIcon`, `TriangleAlertIcon`, `InfoIcon`, `CircleCheckIcon`); labels and tags use `Badge`. Do not style raw `<p>`/`<span>` with colors for messages, and do not put text symbols like "⚠" in labels.

### Why
The user wants one consistent look; raw colored text and long raw error strings looked broken in the Settings dialog.

### How to apply
- Missing component: `printf 'n\n' | bunx --bun shadcn@latest add <name>`, then fix the `cn` import ([[shadcn-cli-cn-import]]) and run prettier on the new file.
- Long error text in an `AlertDescription`: add `wrap-anywhere`, or it overflows the grid.
- Status colors are theme tokens in `styles/globals.css`: `--warning` (with `variant="warning"` we added to `Badge` and `Alert`) and `--info` (neutral highlights, e.g. changed sentences). No raw amber/blue classes. One meaning per color: warning = needs action, info = just marked.
- Do not repeat the same Alert on every list item: one summary Alert above the list (with a bulk action), and per item only a warning Badge with a Tooltip and a `border-l-4 border-l-warning` accent. Example: stale Segment prompts.
- A dropdown panel (issue list, help): `Popover`, not a hand-made `absolute` box. Keyboard keys: `Kbd`.
- Error text for the user: `describeError(error)` (`src/services/errorMessage.ts`) — a clear sentence for known errors (AI key, Invoke status, network/CORS, bad JSON), `String(error)` otherwise. Never show `String(error)` directly.
- Pointer cursor: Tailwind v4 gives buttons none; `src/index.css` base layer sets it for `button`, `[role=button|combobox|tab]`. Draggable items show `GripVerticalIcon` + `cursor-grab`.
- Field help: every field help text is `hint` on `Field`/`ChoiceField`/`TextAreaField`/`SwitchField`, shown only as a help icon next to the label with the text in a `Tooltip`; no help text under inputs (user request 2026-12-15). State warnings (e.g. image unused, line too long) stay visible as `Alert variant="warning"`.
- Inspector layout: main fields first, then `InspectorSection` groups (Look, Continuity, Voice, Delivery, Timing) and `InspectorAdvancedSection` (closed Collapsible) for rare fields (seed, Turbo LoRA, Film LoRAs). Music and sound descriptions have `PhraseSuggestions` chips (`src/domain/soundPhrases.ts`: music by instruments/tempo/rhythm/volume, no mood words, per the H3 guide; sounds as ambience/actions/people); a click adds or removes the phrase in the comma list.
- A long or searchable list: Combobox (`Popover` + `Command`), not `Select`. Inside a `Dialog`, give the `Popover` `modal`, or the list cannot scroll.
- An icon inside a `Badge` in a list item needs `className="text-current"`; `SelectItem`/`CommandItem` otherwise make it muted.
