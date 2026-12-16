import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { CircleCheckIcon } from "lucide-react";
import {
  ChoiceField,
  SecretField,
  SwitchField,
  TextField,
} from "@/components/form/fields";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { translate as t, withParams } from "@/i18n/translate";
import { DEFAULT_INVOKE_URL } from "@/landing/content";
import { invokeClientFor } from "@/services/workflowExport";
import { useAppStore } from "@/state/appStore";
import { describeError } from "@/services/errorMessage";
import { InvokeModelFields } from "./InvokeModelFields";
import { ModelPicker, type ModelProvider } from "./ModelPicker";
import type { AssistantProvider } from "@/storage/database";

interface InvokeCheck {
  connected: boolean;
  text: string;
}

function InvokeCheckAlert({ check }: { check: InvokeCheck }) {
  if (check.connected) {
    return (
      <Alert>
        <CircleCheckIcon />
        <AlertTitle className="line-clamp-none">{check.text}</AlertTitle>
      </Alert>
    );
  }
  return <ErrorAlert title={t.settingsInvokeFailed}>{check.text}</ErrorAlert>;
}

const PROVIDER_FIELDS: Record<
  ModelProvider,
  { keyLabel: () => string; key: SecretSetting; model: ModelSetting }
> = {
  openai: {
    keyLabel: () => t.settingsOpenAiKey,
    key: "openaiKey",
    model: "openaiModel",
  },
  gemini: {
    keyLabel: () => t.settingsGeminiKey,
    key: "geminiKey",
    model: "geminiModel",
  },
};

type SecretSetting = "openaiKey" | "geminiKey";
type ModelSetting = "openaiModel" | "geminiModel";

/** The API key and model of the chosen Prompt Assistant provider. */
function ProviderFields({ provider }: { provider: ModelProvider }) {
  const settings = useAppStore((state) => state.settings);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const fields = PROVIDER_FIELDS[provider];
  return (
    <>
      <SecretField
        label={fields.keyLabel()}
        value={settings[fields.key]}
        onChange={(value) => void updateSettings({ [fields.key]: value })}
      />
      <ModelPicker
        provider={provider}
        apiKey={settings[fields.key]}
        model={settings[fields.model]}
        onChange={(value) => void updateSettings({ [fields.model]: value })}
      />
    </>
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
  const [invokeCheck, setInvokeCheck] = useState<InvokeCheck>();
  const [checkingInvoke, setCheckingInvoke] = useState(false);

  useEffect(() => {
    if (open && settings.invokeUrl) {
      loadInvokeModels().catch(() => undefined);
    }
  }, [open, settings.invokeUrl, loadInvokeModels]);

  async function testInvoke() {
    setInvokeCheck(undefined);
    if (!invokeClientFor(settings)) {
      setInvokeCheck({ connected: false, text: t.settingsInvokeUrlMissing });
      return;
    }
    setCheckingInvoke(true);
    try {
      await loadInvokeModels();
      const { mainModels, loras } = useAppStore.getState().invokeModels;
      setInvokeCheck({
        connected: true,
        text: withParams(t.settingsInvokeConnected, {
          models: mainModels.length,
          count: loras.length,
        }),
      });
    } catch (error) {
      setInvokeCheck({ connected: false, text: describeError(error) });
    } finally {
      setCheckingInvoke(false);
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
        <Tabs defaultValue="assistant">
          <TabsList className="w-full">
            <TabsTrigger value="assistant">{t.settingsAssistant}</TabsTrigger>
            <TabsTrigger value="invoke">{t.settingsInvoke}</TabsTrigger>
          </TabsList>
          <TabsContent value="assistant" className="flex flex-col gap-3 pt-2">
            <ChoiceField
              label={t.settingsProvider}
              value={settings.assistantProvider}
              choices={providers}
              onChange={(assistantProvider) =>
                void updateSettings({ assistantProvider })
              }
            />
            {settings.assistantProvider !== "none" && (
              <>
                <ProviderFields provider={settings.assistantProvider} />
                <SwitchField
                  id="assistant-nsfw"
                  label={t.settingsNsfw}
                  hint={t.settingsNsfwHint}
                  checked={settings.nsfw}
                  onChange={(nsfw) => void updateSettings({ nsfw })}
                />
              </>
            )}
          </TabsContent>
          <TabsContent value="invoke" className="flex flex-col gap-3 pt-2">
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
            <SecretField
              label={t.settingsInvokeToken}
              value={settings.invokeToken}
              onChange={(invokeToken) => void updateSettings({ invokeToken })}
            />
            <Button
              variant="outline"
              className="self-start"
              disabled={checkingInvoke}
              onClick={() => void testInvoke()}
            >
              {checkingInvoke ? t.loading : t.settingsInvokeTest}
            </Button>
            {invokeCheck && <InvokeCheckAlert check={invokeCheck} />}
            <InvokeModelFields />
          </TabsContent>
        </Tabs>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>{t.done}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
