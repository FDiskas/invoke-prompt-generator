import { Loader2Icon, SparklesIcon } from "lucide-react";
import { translate as t } from "@/i18n/translate";

interface AiButtonLabelProps {
  busy: boolean;
  label: string;
}

/** Icon and text of a button that asks the AI: a spinner and "Working…" while it waits. */
export function AiButtonLabel({ busy, label }: AiButtonLabelProps) {
  return busy ? (
    <>
      <Loader2Icon className="animate-spin" aria-hidden />
      {t.loading}
    </>
  ) : (
    <>
      <SparklesIcon aria-hidden />
      {label}
    </>
  );
}
