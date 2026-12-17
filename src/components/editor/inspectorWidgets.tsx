import { ImagePlusIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import { AiButtonLabel } from "@/components/feedback/AiButtonLabel";
import { ErrorAlert } from "@/components/feedback/ErrorAlert";
import { useEffect, useState } from "react";
import {
  createPromptAssistant,
  type DescriptionKind,
} from "@/assistant/promptAssistant";
import {
  ChoiceField,
  Field,
  NumberField,
  TextField,
} from "@/components/form/fields";
import { Button } from "@/components/ui/button";
import { createLora } from "@/domain/factories";
import type { Lora } from "@/domain/schema";
import { translate as t } from "@/i18n/translate";
import { useAppStore } from "@/state/appStore";
import { describeError } from "@/services/errorMessage";

interface AssistButtonProps {
  kind: DescriptionKind;
  text: string;
  onResult: (text: string) => void;
}

/** Lets the Prompt Assistant rewrite a description; hidden when no assistant is set up. */
export function AssistButton({ kind, text, onResult }: AssistButtonProps) {
  const settings = useAppStore((state) => state.settings);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const assistant = createPromptAssistant(settings);
  if (!assistant) {
    return null;
  }

  async function expand() {
    if (!assistant || !text.trim()) {
      return;
    }
    setBusy(true);
    setError("");
    try {
      onResult(await assistant.expandDescription(kind, text));
    } catch (failure) {
      setError(describeError(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        disabled={busy || !text.trim()}
        aria-busy={busy}
        onClick={() => void expand()}
      >
        <AiButtonLabel busy={busy} label={t.assistExpand} />
      </Button>
      {error && <ErrorAlert>{error}</ErrorAlert>}
    </div>
  );
}

interface ImagePickerProps {
  label: string;
  imageId: string | undefined;
  onChange: (imageId: string | undefined) => void;
}

export function ImagePicker({ label, imageId, onChange }: ImagePickerProps) {
  const addImage = useAppStore((state) => state.addImage);
  const ensureImageUrls = useAppStore((state) => state.ensureImageUrls);
  const url = useAppStore((state) =>
    imageId ? state.imageUrls[imageId] : undefined,
  );

  useEffect(() => {
    if (imageId) {
      void ensureImageUrls([imageId]);
    }
  }, [imageId, ensureImageUrls]);

  return (
    <Field label={label}>
      {url ? (
        <div className="relative w-fit">
          <img
            src={url}
            alt={label}
            className="max-h-32 rounded border object-contain"
          />
          <Button
            variant="secondary"
            size="icon-sm"
            className="absolute top-1 right-1"
            onClick={() => onChange(undefined)}
            aria-label={t.remove}
          >
            <XIcon />
          </Button>
        </div>
      ) : (
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed px-3 py-4 text-sm text-muted-foreground hover:bg-accent">
          <ImagePlusIcon className="size-4" /> {t.imageUpload}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) {
                onChange(await addImage(file));
              }
            }}
          />
        </label>
      )}
    </Field>
  );
}

interface LoraListEditorProps {
  label: string;
  loras: readonly Lora[];
  onChange: (loras: Lora[]) => void;
}

const NO_INVOKE_MODEL = "__none__";

export function LoraListEditor({
  label,
  loras,
  onChange,
}: LoraListEditorProps) {
  const invokeLoras = useAppStore((state) => state.invokeModels.loras);
  const update = (loraId: string, change: Partial<Lora>) =>
    onChange(
      loras.map((lora) => (lora.id === loraId ? { ...lora, ...change } : lora)),
    );

  return (
    <Field
      label={label}
      hint={invokeLoras.length === 0 ? t.loraHintNoInvoke : undefined}
    >
      {loras.map((lora) => (
        <div
          key={lora.id}
          className="flex flex-col gap-2 rounded-md border p-2"
        >
          <div className="flex items-end gap-2">
            <div className="flex-1">
              <TextField
                label={t.loraName}
                value={lora.name}
                onChange={(name) => update(lora.id, { name })}
              />
            </div>
            <div className="w-20">
              <NumberField
                label={t.loraWeight}
                value={lora.weight}
                onChange={(weight) => update(lora.id, { weight })}
              />
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() =>
                onChange(loras.filter((item) => item.id !== lora.id))
              }
              aria-label={t.remove}
            >
              <Trash2Icon />
            </Button>
          </div>
          {invokeLoras.length > 0 && (
            <ChoiceField
              label={t.loraInvokeModel}
              value={lora.invokeModel?.key ?? NO_INVOKE_MODEL}
              choices={[
                { value: NO_INVOKE_MODEL, label: t.loraChooseInInvoke },
                ...invokeLoras.map((model) => ({
                  value: model.key,
                  label: model.name,
                })),
              ]}
              onChange={(key) => {
                const invokeModel = invokeLoras.find(
                  (model) => model.key === key,
                );
                update(lora.id, {
                  invokeModel,
                  name: invokeModel?.name ?? lora.name,
                });
              }}
            />
          )}
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        className="self-start"
        onClick={() => onChange([...loras, createLora("")])}
      >
        <PlusIcon /> {t.loraAdd}
      </Button>
    </Field>
  );
}
