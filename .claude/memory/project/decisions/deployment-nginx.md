---
name: deployment-nginx
description: Dokploy deploy via Dockerfile -> unprivileged nginx :8080; CSP inline-script hash guard in build.ts; zod jitless for CSP
keywords: [deployment, dokploy, docker, nginx, csp, security-headers, cache, healthz, zod, jitless, traefik]
source: user decision 2026-12-14 (deploys with Dokploy)
updated: 2026-12-15
---

### Rule / Fact
- Dokploy builds the root `Dockerfile`: `bun run verify` + `bun run build`, then `nginxinc/nginx-unprivileged` serves `dist/` on port 8080, `/healthz` for the health check. Traefik terminates TLS.
- `nginx.conf` → `/etc/nginx/conf.d/default.conf`; `nginx-security-headers.conf` → `/etc/nginx/snippets/security-headers.conf`, included in every location.
- CSP `script-src` lists the sha256 of the landing page's inline theme script. `build.ts` fails (with the new hash) when dist/index.html has an inline script whose hash is not in the headers file.
- `src/lib/zodWithoutEval.ts` (`z.config({ jitless: true })`) is the first import of both entries.

### Why
- No `'unsafe-inline'`/`'unsafe-eval'` for scripts; the theme script must run before paint to avoid a dark-mode flash.
- zod v4 probes `new Function` on first object parse; under the CSP that logs a violation.
- `connect-src` must allow any `http:`/`https:` because the Invoke URL is user-typed (localhost, LAN IP, remote).

### How to apply
- nginx drops inherited `add_header` in any location with its own `add_header`: include the snippet in each new location.
- Keep `absolute_redirect off` or `/app` redirects to `http://host:8080/app/` behind the proxy.
- Hashed bundle names are `<name>-<8 lowercase alnum>.<ext>`: immutable cache; HTML/txt are `no-cache`.
- `sw.js`, icons and the manifest have fixed names: they must stay `no-cache` (they fall to `location /`); `.webmanifest` gets its MIME type in its own location.
- `.dockerignore` excludes `.agents` but re-includes `.agents/skills/h3-prompt-writing/references/*.txt`: `promptAssistant.ts` imports the H3 guides from there, and without them `bun test` fails in the build ("Cannot find module …base-en.txt"). A new import from an ignored folder needs its own `!` line.
- No local docker/nginx in the devcontainer: config syntax is untested until the first deploy.

Related: [[landing-prerender]]
