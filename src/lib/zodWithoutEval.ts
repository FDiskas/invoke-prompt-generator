import { z } from "zod";

// The site's Content-Security-Policy has no 'unsafe-eval'. Without this, zod probes `new Function`
// on the first object parse and the browser logs a CSP violation. Import before any schema is parsed.
z.config({ jitless: true });
