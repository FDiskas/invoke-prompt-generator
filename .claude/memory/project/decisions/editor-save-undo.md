---
name: editor-save-undo
description: Editor toolbar order, Save button with autosave/manual mode and "Saved … ago", unsaved-changes close dialog, Undo/Redo history with merged steps
keywords: [save, autosave, manual save, ctrl+s, undo, redo, history, toolbar, unsaved changes, beforeunload, closeRequested]
source: user request 2026-12-15 (toolbar Save | Undo, Redo | zoom | Export; choose autosave or Save button; show time since save)
updated: 2026-12-15
---

### Rule / Fact
- Editor header (`role="toolbar"`, h-12, every control h-8 / `icon-sm`, groups split by `ToolbarDivider`): back, inline title (border only on hover/focus) | Save | Undo, Redo | Duplicate, Cut in two, Delete (`SelectionActions`: act on the selected Scene or Timeline item, disabled otherwise; cut splits a Scene via `sceneSplit.ts`, an item or Film music via `itemSplit.ts` at its middle, and selects the second part) | `ZoomControls` | issues, Export … Theme, Settings (`EditorView.tsx`). Shortcuts show as `Kbd` in tooltips (`IconButton shortcut`). The brand cell has the Library width (`LIBRARY_WIDTH_CLASS`) and its border-r lines up with the Library border. Controls must not move when their text changes: the save status sits in a fixed `w-36` box, and the problems button comes after Export. Toolbar buttons use the control style (`outline`/`ghost`, `size="sm"`), Export too. `FilmIssues` shows nothing when there are no problems; the Segment count lives only in the Segments panel.
- `SaveControl.tsx`: shadcn `ButtonGroup` = Save button + `DropdownMenu` radio "Autosave" / "Manual save" (`AppSettings.autosave`, default true). The Save button never changes its icon; manual mode: "Save", disabled when nothing is unsaved; autosave: "Autosave", always disabled. Next to it: "Saved 2 minutes ago" (Tooltip = exact time), "Saving…" or "Unsaved changes".
- Store (`appStore.ts`): `saveNow`, `savedAt`, `unsavedChanges`. Autosave saves 400 ms after an edit; manual mode saves only on Save / Ctrl+S. Switching to autosave saves pending edits.
- Closing: back button, browser Back and the app-update reload call `requestCloseFilm`. Manual mode with unsaved edits sets `closeRequested` → `UnsavedChangesGuard` AlertDialog (Cancel / Don't save / Save and close); browser Back re-pushes the Film hash while the dialog is open. `beforeunload` warns in manual mode.
- Undo/Redo: `src/state/editHistory.ts`; every `editFilm` records the Film before it; edits less than 500 ms apart are one step (drags, typing), max 100 steps; history resets when a Film opens. After undo, a selection that no longer exists falls back to the Film.
- Shortcuts: Ctrl+S works also in text fields; Ctrl+Z, Ctrl+Y, Ctrl+Shift+Z only outside text fields (fields keep their own undo).

### Why
- Users are mostly on Windows (Invoke users), so labels show Ctrl shortcuts.
- `closeFilm` alone would silently drop manual-mode edits on browser Back; the close request keeps the Film open until the user decides.

### How to apply
- Any new way to leave the editor must call `requestCloseFilm`, not `closeFilm`.
- New Film state changes must go through `editFilm`, or undo and save status miss them.

Related: [[film-url-history]], [[scene-move-copy]]
