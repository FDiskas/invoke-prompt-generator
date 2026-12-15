import { translate as t } from "@/i18n/translate";
import { APP_PATH, PRODUCT_NAME } from "@/landing/content";
import { ICON_BACKGROUND_HEX, type IconOptions } from "./appIcon";

export const MANIFEST_PATH = "manifest.webmanifest";
export const SERVICE_WORKER_PATH = "sw.js";

export interface IconFile extends IconOptions {
  path: string;
  purpose: "any" | "maskable";
}

/** The clapperboard fills 75% of a normal icon and 60% of a maskable one, inside its 80% safe zone. */
export const ICON_FILES: readonly IconFile[] = [
  { path: "icons/icon-192.png", size: 192, contentScale: 0.75, purpose: "any" },
  { path: "icons/icon-512.png", size: 512, contentScale: 0.75, purpose: "any" },
  {
    path: "icons/icon-maskable-512.png",
    size: 512,
    contentScale: 0.6,
    purpose: "maskable",
  },
  {
    path: "icons/apple-touch-icon.png",
    size: 180,
    contentScale: 0.75,
    purpose: "any",
  },
];

const APPLE_TOUCH_ICON = "icons/apple-touch-icon.png";

/** Web app manifest; paths are relative to the manifest, which sits at the site root. */
export function webManifest(): object {
  return {
    name: PRODUCT_NAME,
    short_name: "Film Builder",
    description: t.landingMetaDescription,
    start_url: `./${APP_PATH}`,
    scope: "./",
    display: "standalone",
    background_color: ICON_BACKGROUND_HEX,
    theme_color: ICON_BACKGROUND_HEX,
    categories: ["productivity", "entertainment"],
    icons: ICON_FILES.filter((icon) => icon.path !== APPLE_TOUCH_ICON).map(
      (icon) => ({
        src: icon.path,
        sizes: `${icon.size}x${icon.size}`,
        type: "image/png",
        purpose: icon.purpose,
      }),
    ),
  };
}

/** Head tags that link a page to the manifest; `pathToRoot` is "./" at the root and "../" one level down. */
export function pwaHeadTags(pathToRoot: string): string {
  return [
    `<link rel="manifest" href="${pathToRoot}${MANIFEST_PATH}">`,
    `<link rel="apple-touch-icon" href="${pathToRoot}${APPLE_TOUCH_ICON}">`,
    '<meta name="mobile-web-app-capable" content="yes">',
    `<meta name="apple-mobile-web-app-title" content="${PRODUCT_NAME}">`,
  ].join("\n    ");
}
