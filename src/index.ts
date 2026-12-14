import { serve } from "bun";
import appPage from "./app/index.html";
import landingPage from "./index.html";
import { llmsTxt, robotsTxt } from "./landing/siteFiles";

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
  },

  development: process.env.NODE_ENV !== "production" && {
    hmr: true,
    console: true,
  },
});

console.log(`Film Scene Builder running at ${server.url}`);
