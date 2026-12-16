import { createExample, type ExampleId } from "@/domain/examples/examples";
import type { Film } from "@/domain/schema";
import { translate as t } from "@/i18n/translate";
import { exampleHash } from "@/navigation/filmRoute";
import { APP_PATH } from "./content";

/** Folder of the demo videos, relative to the landing page; build.ts copies `public/` to the site root. */
export const DEMO_MEDIA_PATH = "demos";

/**
 * One landing page demo: a video rendered from an example Film, shown next to that Film's
 * Timeline. To add a demo, add an example Film, an entry here, and its video in `public/demos/`.
 */
export interface LandingDemo {
  /** Also the video file name: `public/demos/<exampleId>.mp4`. */
  exampleId: ExampleId;
  title: string;
  summary: string;
  film: Film;
  /** Still image shown before the video plays: `public/demos/<poster>`. */
  poster?: string;
}

function demoOf(
  exampleId: ExampleId,
  text: Pick<LandingDemo, "title" | "summary">,
): LandingDemo {
  return { exampleId, ...text, film: createExample(exampleId) };
}

export function landingDemos(): LandingDemo[] {
  return [
    demoOf("midnight-ramen", {
      title: t.landingDemoRamenTitle,
      summary: t.landingDemoRamenSummary,
    }),
    demoOf("cactus-hug", {
      title: t.landingDemoCactusTitle,
      summary: t.landingDemoCactusSummary,
    }),
    demoOf("hush-one", {
      title: t.landingDemoHushTitle,
      summary: t.landingDemoHushSummary,
    }),
  ];
}

export function demoVideoSrc(demo: LandingDemo): string {
  return `${DEMO_MEDIA_PATH}/${demo.exampleId}.mp4`;
}

export function demoPosterSrc(demo: LandingDemo): string | undefined {
  return demo.poster && `${DEMO_MEDIA_PATH}/${demo.poster}`;
}

/** Opens the app, which saves a new copy of the demo's example Film and opens it in the editor. */
export function demoEditorHref(demo: LandingDemo): string {
  return `${APP_PATH}${exampleHash(demo.exampleId)}`;
}
