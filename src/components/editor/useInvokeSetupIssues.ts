import { useMemo } from "react";
import type { Film } from "@/domain/schema";
import { chooseModels } from "@/invoke/invokeModels";
import { checkInvokeSetup, type InvokeSetupIssue } from "@/invoke/invokeSetup";
import { modelChoiceOf } from "@/services/workflowExport";
import { useAppStore } from "@/state/appStore";

/** Checks the open Film against the models of the Invoke install in Settings. */
export function useInvokeSetupIssues(
  film: Film | undefined,
): InvokeSetupIssue[] {
  const settings = useAppStore((state) => state.settings);
  const catalog = useAppStore((state) => state.invokeModels);
  const connection = useAppStore((state) => state.invokeConnection);
  return useMemo(() => {
    if (!film) {
      return [];
    }
    const chosen = chooseModels(
      catalog,
      modelChoiceOf(settings),
      film.continuityMode,
    );
    return checkInvokeSetup({ film, connection, catalog, chosen });
  }, [film, settings, catalog, connection]);
}
