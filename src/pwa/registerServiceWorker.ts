const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000;

export interface ServiceWorkerOptions {
  /** Path of sw.js from the current page, e.g. "./sw.js" at the root, "../sw.js" one level down. */
  scriptPath: string;
  /** Called when a new deployment has taken over this page; the page still runs the old code. */
  onNewVersion?: () => void;
}

let started = false;

function watchForNewVersion(onNewVersion: () => void): void {
  let controlled = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // The first worker taking over a page that had none is the first install, not an update.
    if (controlled) {
      onNewVersion();
    }
    controlled = true;
  });
}

async function registerAndPoll(scriptPath: string): Promise<void> {
  // updateViaCache "none": a CDN in front of the site may cache sw.js for hours
  // (Cloudflare sent max-age=14400), which would hide a deployment from an open page.
  const registration = await navigator.serviceWorker.register(scriptPath, {
    updateViaCache: "none",
  });
  const checkForUpdate = () =>
    void registration.update().catch(() => undefined);
  setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkForUpdate();
    }
  });
}

/** Makes the site work offline and installable; production builds only, once per page. */
export function registerServiceWorker({
  scriptPath,
  onNewVersion,
}: ServiceWorkerOptions): void {
  if (
    started ||
    process.env.NODE_ENV !== "production" ||
    !("serviceWorker" in navigator)
  ) {
    return;
  }
  started = true;
  if (onNewVersion) {
    watchForNewVersion(onNewVersion);
  }
  const start = () =>
    registerAndPoll(scriptPath).catch((error: unknown) =>
      console.warn("Service worker registration failed", error),
    );
  if (document.readyState === "complete") {
    void start();
  } else {
    window.addEventListener("load", () => void start(), { once: true });
  }
}
