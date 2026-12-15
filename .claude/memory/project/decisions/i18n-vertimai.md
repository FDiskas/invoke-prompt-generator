---
name: i18n-vertimai
description: UI translations use the tiny vertimai translate-template, English default, Lithuanian later
keywords: [i18n, translations, vertimai, translate, ui-language, lt, en]
source: user decision 2026-12-14
updated: 2026-12-15
---

### Rule / Fact
Use the template from https://github.com/FDiskas/vertimai/blob/main/src/templates/translate-template.ts. Strings live in `locales/translations.json` as `{ "<key>": { "en": "...", "lt": "..." } }`; plurals as `{ one, other }`. Default language `en`.

### Why
The user owns this library and wants it instead of a heavy i18n dependency.

### How to apply
- `src/locales/translations.json` keys are NOT sorted: add or remove a key in place, never re-sort or re-dump the whole file (a sort rewrites hundreds of lines).
- `translate.<key>` is a plain object; `withParams(template, {name})` fills `{name}` tokens.
- `setTranslateLanguage()` mutates `translate` in place, so React does not re-render on its own: remount the tree (change a `key`) or keep language in state when switching.
