import { useEffect, useState } from "react";
import { ChoiceField, TextField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import {
  GeminiClient,
  type LanguageModelClient,
  OpenAiClient,
} from "@/assistant/providers";
import { translate as t, withParams } from "@/i18n/translate";
import { DEFAULT_INVOKE_URL } from "@/landing/content";
import { invokeClientFor } from "@/services/workflowExport";
import { useAppStore } from "@/state/appStore";
import { InvokeModelFields } from "./InvokeModelFields";
import type { AssistantProvider } from "@/storage/database";

interface ModelPickerProps {
  label: string;
  model: string;
  createClient: () => LanguageModelClient | undefined;
  onChange: (model: string) => void;
}

function ModelPicker({
  label,
  model,
  createClient,
  onChange,
}: ModelPickerProps) {
  const [models, setModels] = useState<string[]>(model ? [model] : []);
  const [status, setStatus] = useState("");

  async function loadModels() {
    const client = createClient();
    if (!client) {
      setStatus(t.settingsKeyMissing);
      return;
    }
    setStatus(t.loading);
    try {
      setModels(await client.listModels());
      setStatus("");
    } catch (error) {
      setStatus(String(error));
    }
  }

  return (
    <div className="flex items-end gap-2">
      <div className="flex-1">
        <ChoiceField
          label={label}
          value={model || undefined}
          placeholder={t.settingsChooseModel}
          choices={models.map((value) => ({ value, label: value }))}
          onChange={onChange}
        />
      </div>
      <Button variant="outline" onClick={() => void loadModels()}>
        {t.settingsLoadModels}
      </Button>
      {status && (
        <p className="basis-full text-xs text-muted-foreground">{status}</p>
      )}
    </div>
  );
}

interface SettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SettingsDialog({ open, onOpenChange }: SettingsDialogProps) {
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const loadInvokeModels = useAppStore((state) => state.loadInvokeModels);
  const [invokeStatus, setInvokeStatus] = useState("");

  useEffect(() => {
    if (open && settings.invokeUrl) {
      loadInvokeModels().catch(() => undefined);
    }
  }, [open, settings.invokeUrl, loadInvokeModels]);

  async function testInvoke() {
    if (!invokeClientFor(settings)) {
      setInvokeStatus(t.settingsInvokeUrlMissing);
      return;
    }
    setInvokeStatus(t.loading);
    try {
      await loadInvokeModels();
      const { mainModels, loras } = useAppStore.getState().invokeModels;
      setInvokeStatus(
        withParams(t.settingsInvokeConnected, {
          models: mainModels.length,
          count: loras.length,
        }),
      );
    } catch (error) {
      setInvokeStatus(String(error));
    }
  }

  const providers: { value: AssistantProvider; label: string }[] = [
    { value: "none", label: t.settingsProviderNone },
    { value: "openai", label: "OpenAI" },
    { value: "gemini", label: "Google Gemini" },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.settingsTitle}</DialogTitle>
          <DialogDescription>{t.settingsKeysLocal}</DialogDescription>
        </DialogHeader>
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t.settingsAssistant}</h3>
          <ChoiceField
            label={t.settingsProvider}
            value={settings.assistantProvider}
            choices={providers}
            onChange={(assistantProvider) =>
              void updateSettings({ assistantProvider })
            }
          />
          <TextField
            label={t.settingsOpenAiKey}
            type="password"
            value={settings.openaiKey}
            onChange={(openaiKey) => void updateSettings({ openaiKey })}
          />
          <ModelPicker
            label={t.settingsOpenAiModel}
            model={settings.openaiModel}
            createClient={() =>
              settings.openaiKey
                ? new OpenAiClient(settings.openaiKey)
                : undefined
            }
            onChange={(openaiModel) => void updateSettings({ openaiModel })}
          />
          <TextField
            label={t.settingsGeminiKey}
            type="password"
            value={settings.geminiKey}
            onChange={(geminiKey) => void updateSettings({ geminiKey })}
          />
          <ModelPicker
            label={t.settingsGeminiModel}
            model={settings.geminiModel}
            createClient={() =>
              settings.geminiKey
                ? new GeminiClient(settings.geminiKey)
                : undefined
            }
            onChange={(geminiModel) => void updateSettings({ geminiModel })}
          />
        </section>
        <Separator />
        <section className="flex flex-col gap-3">
          <h3 className="text-sm font-semibold">{t.settingsInvoke}</h3>
          <p className="text-xs text-muted-foreground">
            {t.settingsInvokeHint}
          </p>
          <TextField
            label={t.settingsInvokeUrl}
            type="url"
            placeholder={DEFAULT_INVOKE_URL}
            value={settings.invokeUrl}
            onChange={(invokeUrl) => void updateSettings({ invokeUrl })}
          />
          <TextField
            label={t.settingsInvokeToken}
            type="password"
            value={settings.invokeToken}
            onChange={(invokeToken) => void updateSettings({ invokeToken })}
          />
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => void testInvoke()}>
              {t.settingsInvokeTest}
            </Button>
            <span className="text-xs text-muted-foreground">
              {invokeStatus}
            </span>
          </div>
          <InvokeModelFields />
        </section>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>{t.done}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
