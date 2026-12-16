import { serve } from "bun";
import appPage from "./app/index.html";
import landingPage from "./index.html";
import { llmsTxt, robotsTxt } from "./landing/siteFiles";

/** Same folder build.ts copies to the site root: the landing page demo videos. */
const DEMO_MEDIA_DIR = "public/demos";
const SAFE_FILE_NAME = /^[\w-][\w.-]*$/;

/** Bun.file answers Range requests itself, so the demo videos can seek. */
async function demoMediaResponse(fileName: string): Promise<Response> {
  const file = Bun.file(`${DEMO_MEDIA_DIR}/${fileName}`);
  const isServable = SAFE_FILE_NAME.test(fileName) && (await file.exists());
  return isServable
    ? new Response(file)
    : new Response("Not found", { status: 404 });
}

const textResponse = (body: string) =>
  new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });

// Dev server only; production is the static dist/ from build.ts, where the landing page is prerendered.
const server = serve({
  routes: {
    "/": landingPage,
    "/app": Response.redirect("/app/"),
    "/app/*": appPage,
    "/robots.txt": () => textResponse(robotsTxt(undefined)),
    "/llms.txt": () => textResponse(llmsTxt(undefined)),
    "/demos/:file": (request) => demoMediaResponse(request.params.file),
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`Film Scene Builder running at ${server.url}`);
