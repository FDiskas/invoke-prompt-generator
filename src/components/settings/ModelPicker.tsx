import {
  CheckIcon,
  ChevronsUpDownIcon,
  InfoIcon,
  TriangleAlertIcon,
} from "lucide-react";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { useState } from "react";
import { Field } from "@/components/form/fields";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  groupModels,
  type ModelGroupKind,
  type ModelProblem,
  type RatedModel,
  type RateModel,
  rankModels,
  rateGeminiModel,
  rateOpenAiModel,
} from "@/assistant/modelSuitability";
import {
  GeminiClient,
  type LanguageModelClient,
  OpenAiClient,
} from "@/assistant/providers";
import { translate as t, withParams } from "@/i18n/translate";
import { cn } from "@/lib/utils";
import { describeError } from "@/services/errorMessage";
import type { AssistantProvider } from "@/storage/database";

export type ModelProvider = Exclude<AssistantProvider, "none">;

interface ModelSource {
  label: () => string;
  createClient: (apiKey: string) => LanguageModelClient;
  rateModel: RateModel;
}

const MODEL_SOURCES: Record<ModelProvider, ModelSource> = {
  openai: {
    label: () => t.settingsOpenAiModel,
    createClient: (apiKey) => new OpenAiClient(apiKey),
    rateModel: rateOpenAiModel,
  },
  gemini: {
    label: () => t.settingsGeminiModel,
    createClient: (apiKey) => new GeminiClient(apiKey),
    rateModel: rateGeminiModel,
  },
};

function groupHeading(kind: ModelGroupKind): string {
  const headings: Record<ModelGroupKind, string> = {
    recommended: t.settingsModelGroupRecommended,
    light: t.settingsModelGroupLight,
    olderVersions: t.settingsModelGroupOlderVersions,
    unsuitable: t.settingsModelGroupUnsuitable,
  };
  return headings[kind];
}

function problemText(problem: ModelProblem, model: RatedModel): string {
  const texts: Record<ModelProblem, string> = {
    shutdownAnnounced: withParams(t.settingsModelShutdownAnnounced, {
      date: model.shutdownDate ?? "",
    }),
    responsesApiOnly: t.settingsModelResponsesApiOnly,
    outdated: t.settingsModelOutdated,
    noSystemInstruction: t.settingsModelNoSystemInstruction,
    specialPurpose: t.settingsModelSpecialPurpose,
    smallOutput: t.settingsModelSmallOutput,
    smallContext: t.settingsModelSmallContext,
  };
  return texts[problem];
}

function ModelWarning({ model }: { model: RatedModel }) {
  const { rating } = model;
  if (rating.tier === "recommended") return null;
  const unsuitable = rating.tier === "unsuitable";
  return (
    <Alert variant={unsuitable ? "destructive" : "default"}>
      {unsuitable ? <TriangleAlertIcon /> : <InfoIcon />}
      <AlertTitle className="line-clamp-none">
        {unsuitable ? t.settingsModelUnusable : t.settingsModelWarning}
      </AlertTitle>
      <AlertDescription>
        {unsuitable ? problemText(rating.problem, model) : t.settingsModelLight}
      </AlertDescription>
    </Alert>
  );
}

interface ModelOptionProps {
  model: RatedModel;
  selected: boolean;
  best: boolean;
}

function ModelOption({ model, selected, best }: ModelOptionProps) {
  const { rating } = model;
  return (
    <>
      <CheckIcon className={cn(selected ? "opacity-100" : "opacity-0")} />
      <div className="flex min-w-0 flex-col">
        <span className="truncate">{model.id}</span>
        {rating.tier === "unsuitable" && (
          <span className="text-xs text-muted-foreground">
            {problemText(rating.problem, model)}
          </span>
        )}
      </div>
      {best && <Badge className="ml-auto">{t.settingsModelBest}</Badge>}
    </>
  );
}

interface ModelComboboxProps {
  label: string;
  model: string;
  models: readonly RatedModel[];
  onChange: (model: string) => void;
}

/** A searchable model list in groups; unsuitable models are shown but cannot be chosen. */
function ModelCombobox({ label, model, models, onChange }: ModelComboboxProps) {
  const [open, setOpen] = useState(false);
  const groups = groupModels(models);
  const bestModelId = groups.find((group) => group.kind === "recommended")
    ?.models[0]?.id;

  function choose(id: string) {
    onChange(id);
    setOpen(false);
  }

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={label}
          className="w-full justify-between font-normal"
        >
          <span className={cn("truncate", !model && "text-muted-foreground")}>
            {model || t.settingsChooseModel}
          </span>
          <ChevronsUpDownIcon className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-72 p-0"
      >
        <Command>
          <CommandInput placeholder={t.settingsSearchModels} />
          <CommandList>
            <CommandEmpty>{t.settingsNoModelFound}</CommandEmpty>
            {groups.map((group) => (
              <CommandGroup key={group.kind} heading={groupHeading(group.kind)}>
                {group.models.map((listed) => (
                  <CommandItem
                    key={listed.id}
                    value={listed.id}
                    disabled={listed.rating.tier === "unsuitable"}
                    onSelect={() => choose(listed.id)}
                  >
                    <ModelOption
                      model={listed}
                      selected={listed.id === model}
                      best={listed.id === bestModelId}
                    />
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

interface ModelPickerProps {
  provider: ModelProvider;
  apiKey: string;
  model: string;
  onChange: (model: string) => void;
}

export function ModelPicker({
  provider,
  apiKey,
  model,
  onChange,
}: ModelPickerProps) {
  const source = MODEL_SOURCES[provider];
  const [models, setModels] = useState<RatedModel[]>(() =>
    model ? rankModels([{ id: model }], source.rateModel) : [],
  );
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const selected = models.find((listed) => listed.id === model);

  async function loadModels() {
    setLoadError("");
    if (!apiKey) {
      setLoadError(t.settingsKeyMissing);
      return;
    }
    setLoading(true);
    try {
      const listed = await source.createClient(apiKey).listModels();
      setModels(rankModels(listed, source.rateModel));
    } catch (error) {
      setLoadError(describeError(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <Field label={source.label()}>
            <ModelCombobox
              label={source.label()}
              model={model}
              models={models}
              onChange={onChange}
            />
          </Field>
        </div>
        <Button
          variant="outline"
          disabled={loading}
          onClick={() => void loadModels()}
        >
          {loading ? t.loading : t.settingsLoadModels}
        </Button>
      </div>
      {selected && <ModelWarning model={selected} />}
      {loadError && (
        <ErrorAlert title={t.settingsLoadModelsFailed}>{loadError}</ErrorAlert>
      )}
    </div>
  );
}
