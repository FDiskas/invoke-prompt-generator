import type { Film, Scene } from "./schema";

/** Ready-made Styles, written the way MiniMax H3 understands them best. */
export const STYLE_PRESETS = [
  "Live-action, cinematic",
  "Live-action, documentary style",
  "UGC smartphone footage, authentic handheld look",
  "2D-animated",
  "3D CG animated",
  "Claymation stop-motion",
  "Watercolor animated",
  "Vintage film, 16mm grain",
  "Anime style",
] as const;

/** The Style a Scene is shown in: its own Style if it sets one, else the Film Style. */
export function sceneStyle(
  film: Pick<Film, "style">,
  scene: Pick<Scene, "style">,
): string {
  return (scene.style ?? film.style ?? "").trim();
}

export function isStylePreset(style: string): boolean {
  return (STYLE_PRESETS as readonly string[]).includes(style);
}
