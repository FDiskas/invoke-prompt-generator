---
name: secret-field-masking
description: API keys/tokens use SecretField - type="text" masked by -webkit-text-security, never type="password" (browser password managers overwrite keys and prompt to save)
keywords: [api key, token, password manager, autofill, save password prompt, SecretField, settings, 401]
source: user report 2026-12-15 (OpenAI key replaced, 401; "Update saved password?" popup)
updated: 2026-12-15
---

### Rule / Fact
Every API key or token input uses `SecretField` (`src/components/form/fields.tsx`): a `type="text"` input masked with `[-webkit-text-security:disc]`, `autoComplete="off"`, password-manager ignore attributes, and a show/hide eye `Button`. Never use `type="password"` for keys.

### Why
- With `type="password"` the browser filled a saved localhost password into the OpenAI key field; `onChange` saved it, and model loading failed with 401.
- `autoComplete="new-password"` and `data-1p-ignore`/`data-lpignore` did not stop the browser's own "Update saved password?" prompt; only a non-password input does.
- `-webkit-text-security` works in Chrome, Safari and Firefox 114+.

Related: [[shadcn-first-ui]]
