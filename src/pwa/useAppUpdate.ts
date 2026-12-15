import { useEffect, useState } from "react";
import { toast } from "sonner";
import { translate as t } from "@/i18n/translate";
import { useAppStore } from "@/state/appStore";
import { registerServiceWorker } from "./registerServiceWorker";

/** sw.js sits at the site root; the editor page is one level down, at app/. */
const SERVICE_WORKER_FROM_APP = "../sw.js";

/**
 * Keeps the editor on the latest deployment: in the catalog it reloads at once; in the editor it asks first,
 * and saves the open Film before it reloads.
 */
export function useAppUpdate(): void {
  const view = useAppStore((state) => state.view);
  const closeFilm = useAppStore((state) => state.closeFilm);
  const [newVersion, setNewVersion] = useState(false);

  useEffect(() => {
    registerServiceWorker({
      scriptPath: SERVICE_WORKER_FROM_APP,
      onNewVersion: () => setNewVersion(true),
    });
  }, []);

  useEffect(() => {
    if (!newVersion) {
      return;
    }
    if (view === "catalog") {
      window.location.reload();
      return;
    }
    const toastId = toast.info(t.appUpdateReady, {
      duration: Number.POSITIVE_INFINITY,
      action: {
        label: t.appUpdateReload,
        onClick: () => void closeFilm().then(() => window.location.reload()),
      },
    });
    return () => {
      toast.dismiss(toastId);
    };
  }, [newVersion, view, closeFilm]);
}
