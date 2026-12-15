import { ChevronDownIcon } from "lucide-react";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { ChoiceField } from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { InvokeModelIdentifier } from "@/domain/schema";
import { translate as t, withParams } from "@/i18n/translate";
import {
  AUTOMATIC_CHOICE,
  chooseModels,
  MODEL_FOLDER,
  transformersFor,
} from "@/invoke/invokeModels";
import { modelChoiceOf } from "@/services/workflowExport";
import { useAppStore } from "@/state/appStore";
import type { AppSettings } from "@/storage/database";

const AUTOMATIC = "__automatic";

interface ModelFieldProps {
  label: string;
  hint?: string;
  models: readonly InvokeModelIdentifier[];
  guess: InvokeModelIdentifier | undefined;
  /** Shown as "Automatic: …" when nothing can be guessed. */
  noGuess: string;
  /** Offers "From the H3 model folder", stored as {@link MODEL_FOLDER}. */
  allowModelFolder?: boolean;
  setting: keyof AppSettings & `invoke${string}Key`;
}

function ModelField({
  label,
  hint,
  models,
  guess,
  noGuess,
  allowModelFolder = false,
  setting,
}: ModelFieldProps) {
  const stored = useAppStore((state) => state.settings[setting]);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const choices = [
    {
      value: AUTOMATIC,
      label: withParams(t.settingsInvokeAutomatic, {
        name: guess?.name ?? noGuess,
      }),
    },
    ...(allowModelFolder
      ? [{ value: MODEL_FOLDER, label: t.settingsInvokeModelFolder }]
      : []),
    ...models.map((model) => ({ value: model.key, label: model.name })),
  ];
  return (
    <div className="flex flex-col gap-1">
      <ChoiceField
        label={label}
        value={stored || AUTOMATIC}
        choices={choices}
        onChange={(value) =>
          void updateSettings({ [setting]: value === AUTOMATIC ? "" : value })
        }
      />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** Picks the Invoke models that exported workflows use; shown once Invoke has answered. */
export function InvokeModelFields() {
  const settings = useAppStore((state) => state.settings);
  const catalog = useAppStore((state) => state.invokeModels);
  const frameChainGuess = chooseModels(catalog, AUTOMATIC_CHOICE, "frameChain");
  const referenceGuess = chooseModels(catalog, AUTOMATIC_CHOICE, "reference");
  const chosen = chooseModels(catalog, modelChoiceOf(settings), "frameChain");

  if (catalog.mainModels.length === 0 && catalog.loras.length === 0) {
    return null;
  }
  return (
    <Collapsible
      defaultOpen={!chosen.main}
      className="group/model-files flex flex-col gap-3"
    >
      <CollapsibleTrigger asChild>
        <Button variant="ghost" className="justify-between px-2">
          {t.settingsInvokeModelFiles}
          <ChevronDownIcon className="transition-transform group-data-[state=open]/model-files:rotate-180" />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3">
        <ModelField
          label={t.settingsInvokeMainModel}
          models={catalog.mainModels}
          guess={frameChainGuess.main}
          noGuess={t.settingsInvokePickInForm}
          setting="invokeMainModelKey"
        />
        <ModelField
          label={t.settingsInvokeFl2vaTransformer}
          hint={t.settingsInvokeFl2vaTransformerHint}
          models={transformersFor(catalog, "frameChain")}
          guess={frameChainGuess.transformer}
          noGuess={t.settingsInvokeModelFolder}
          allowModelFolder
          setting="invokeFl2vaTransformerKey"
        />
        <ModelField
          label={t.settingsInvokeRef2vaTransformer}
          hint={t.settingsInvokeRef2vaTransformerHint}
          models={transformersFor(catalog, "reference")}
          guess={referenceGuess.transformer}
          noGuess={t.settingsInvokePickInForm}
          setting="invokeRef2vaTransformerKey"
        />
        <ModelField
          label={t.settingsInvokeTextEncoder}
          hint={t.settingsInvokeTextEncoderHint}
          models={catalog.textEncoders}
          guess={frameChainGuess.textEncoder}
          noGuess={t.settingsInvokeModelFolder}
          allowModelFolder
          setting="invokeTextEncoderKey"
        />
        <ModelField
          label={t.settingsInvokeTurboLora}
          models={catalog.loras}
          guess={frameChainGuess.turboLora}
          noGuess={t.settingsInvokePickInForm}
          setting="invokeTurboLoraKey"
        />
      </CollapsibleContent>
      {!chosen.main && <ErrorAlert>{t.settingsInvokeNoMainModel}</ErrorAlert>}
    </Collapsible>
  );
}
