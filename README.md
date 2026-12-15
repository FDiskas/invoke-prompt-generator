# Film Scene Builder

![Film Scene Builder](https://invoke.coders.lt/og-image.png)

**Try it: [invoke.coders.lt](https://invoke.coders.lt/)** — free, runs in your browser, no account. Your films stay in your browser.

Browser app to build a Film on a timeline (scenes, characters, dialogue, sounds, camera moves, start images) and export it as one **Invoke Community Edition v7** workflow that renders it with **MiniMax H3** as seamless segments with sound.

New here? Open the app and click **Open the example film** to explore a ready-made 30 second film, then export its workflow and render it in Invoke.

- Plan and requirements: [docs/PLAN.md](docs/PLAN.md)
- Domain terms: [GLOSSARY.md](GLOSSARY.md)
- Decisions: [docs/adr/](docs/adr/)

## Commands

```bash
bun install     # install dependencies
bun dev         # dev server with hot reload
bun test        # unit tests
bun check       # type check
bun run build   # production build into dist/
```

## Pages and build

- `/` is the landing page ([src/index.html](src/index.html), [src/landing/](src/landing/)). `bun run build` prerenders it into `dist/index.html`, and the browser hydrates it on load.
- `/app/` is the editor ([src/app/index.html](src/app/index.html)), rendered only in the browser.
- The build also writes `robots.txt`, `llms.txt`, `sitemap.xml` and the `og-image.png` social preview (drawn by the build, no image files in git). `SITE_URL` (for example `SITE_URL=https://films.example.com/ bun run build`) sets the canonical link, `og:url`, `og:image` and absolute URLs in `llms.txt`; without it those tags are left out.
- Landing page text lives in `src/locales/translations.json` (`landing*` keys). The page, its JSON-LD and `llms.txt` use the same text.

## Offline use and updates (PWA)

`bun run build` also makes the site an installable PWA ([src/pwa/](src/pwa/)):

- `manifest.webmanifest` and PNG icons (drawn by the build from the favicon shapes; no image files in git). The installed app opens the editor.
- `sw.js` precaches the pages, bundles, icons and manifest of this build. Pages load network-first, so online users always get the latest deployment; offline they get the precached copy. Bundles load cache-first. Requests to other origins (Invoke, Gemini, OpenAI) never go through the worker.
- Auto update: every deployment gets a new cache (the build ID is a hash of the precached files). The new worker takes over at once and deletes old caches. The catalog reloads at once; the editor shows "Save and reload". Open pages check for updates when they become visible and every hour.
- The app asks for persistent storage (`navigator.storage.persist()`), so the browser does not evict the films in IndexedDB.
- The service worker is registered in production builds only, not on the dev server.

## Deployment (Docker, Dokploy)

The [Dockerfile](Dockerfile) runs `bun run verify` (type check and tests) and `bun run build`, then serves `dist/` with unprivileged nginx on port **8080**. The health check is `/healthz`.

In Dokploy:

1. Create an application with build type **Dockerfile**.
2. The Dockerfile defaults `SITE_URL` to `https://invoke.coders.lt/`. For another domain, set the build argument `SITE_URL=https://<your-domain>/` (it sets the canonical link, `sitemap.xml` and social preview URLs).
3. Add the domain with container port `8080` and HTTPS on. Traefik terminates TLS; nginx only serves files.

nginx files:

- [nginx.conf](nginx.conf): long cache for hashed bundle files, `no-cache` for HTML and text files, so a new deployment shows at once.
- [nginx-security-headers.conf](nginx-security-headers.conf): CSP and other security headers. The CSP allows the landing page's inline theme script by its hash. If you change that script, `bun run build` fails and prints the new hash to put in `script-src`.

## Connecting to Invoke (optional)

The Invoke connection fills LoRA fields from your Invoke model list and uploads start and reference images. The browser calls the Invoke API directly, so Invoke must allow this page's origin (CORS).

1. Open `invokeai.yaml` in your Invoke root folder and add:

   ```yaml
   # Put user settings here - see https://invoke.ai/configuration/invokeai-yaml/:
   multiuser: false

   allow_origins:
     - http://localhost:3000 # replace with your page's exact origin, e.g. https://films.example.com
   allow_methods: ["*"]
   allow_headers: ["*"]
   allow_credentials: true
   ```

   The origin must match exactly: scheme, host and port, with no trailing slash.

2. Restart Invoke.
3. If the browser asks for permission to reach devices on the local network, allow it.
4. In this app, open **Settings**, check **Invoke URL** (default `http://localhost:9090`; change it if Invoke runs elsewhere) and click **Test connection**. With `multiuser: false`, leave **Access token** empty.

Without a connection, export still works: you pick the LoRAs and images in the Invoke form.

## Using the exported workflow

1. In Invoke, open the Workflow Editor and load the downloaded `*.workflow.json`.
2. In the form, select the MiniMax H3 model (and the Ref2VA single-file transformer in reference mode).
3. Fill every empty image and LoRA field (they are pre-filled when an Invoke connection is set in Settings).
4. Run it. Each segment appears in the gallery; the node labelled **Film** is the joined result.

Data (films, images, API keys) is stored in this browser's IndexedDB. Catalog export never includes API keys or Invoke IDs.

## License

[MIT](LICENSE)
