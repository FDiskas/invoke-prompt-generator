import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { LandingRoot } from "./LandingPage";
import { landingHeadTags, type SiteUrl } from "./siteFiles";

const TITLE_ELEMENT = /<title>[^<]*<\/title>/;
const EMPTY_ROOT = '<div id="root"></div>';

function replaceOnce(
  html: string,
  target: string | RegExp,
  replacement: string,
): string {
  if (!html.match(target)) {
    throw new Error(`Landing shell has no ${String(target)} to replace`);
  }
  return html.replace(target, () => replacement);
}

/** Fills the built landing shell with the rendered page and its SEO head, so the browser only hydrates it. */
export function prerenderLanding(shellHtml: string, siteUrl: SiteUrl): string {
  const markup = renderToString(createElement(LandingRoot));
  const withHead = replaceOnce(
    shellHtml,
    TITLE_ELEMENT,
    landingHeadTags(siteUrl),
  );
  return replaceOnce(withHead, EMPTY_ROOT, `<div id="root">${markup}</div>`);
}
