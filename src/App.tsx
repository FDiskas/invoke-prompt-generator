import { ThemeProvider } from "next-themes";
import { useEffect, useState } from "react";
import { CatalogView } from "@/components/catalog/CatalogView";
import { EditorView } from "@/components/editor/EditorView";
import { ConfirmDialogHost } from "@/components/feedback/confirmDialog";
import { SettingsDialog } from "@/components/settings/SettingsDialog";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useFilmHistory } from "@/navigation/useFilmHistory";
import { useAppUpdate } from "@/pwa/useAppUpdate";
import { useAppStore } from "@/state/appStore";
import { requestPersistentStorage } from "@/storage/persistentStorage";
import "./index.css";

const TOOLTIP_DELAY_MS = 300;

export function App() {
  const view = useAppStore((state) => state.view);
  const loadApp = useAppStore((state) => state.loadApp);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useAppUpdate();
  useFilmHistory();

  useEffect(() => {
    void loadApp();
    void requestPersistentStorage().catch(() => undefined);
  }, [loadApp]);

  const openSettings = () => setSettingsOpen(true);

  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
        {view === "editor" ? (
          <EditorView onOpenSettings={openSettings} />
        ) : (
          <CatalogView onOpenSettings={openSettings} />
        )}
        <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
        <ConfirmDialogHost />
        <Toaster position="bottom-right" richColors />
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
