import { ChoiceField, NumberField } from "@/components/form/fields";
import type { SceneTransition, SceneTransitionKind } from "@/domain/schema";
import {
  hasTransitionLength,
  transitionSeconds,
} from "@/domain/sceneTransition";
import { translate as t } from "@/i18n/translate";

const TRANSITION_STEP_SECONDS = 0.25;

interface TransitionFieldProps {
  value: SceneTransition | undefined;
  onChange: (transition: SceneTransition) => void;
}

/** How a Scene joins the previous one in the final Film, with a length for crossfades and fades. */
export function TransitionField({ value, onChange }: TransitionFieldProps) {
  const kind = value?.kind ?? "seamless";
  const choices: { value: SceneTransitionKind; label: string }[] = [
    { value: "seamless", label: t.transitionSeamless },
    { value: "cut", label: t.transitionCut },
    { value: "crossfade", label: t.transitionCrossfade },
    { value: "fadeThroughBlack", label: t.transitionFadeThroughBlack },
  ];
  return (
    <div className="flex flex-col gap-2">
      <ChoiceField
        label={t.sceneTransition}
        value={kind}
        choices={choices}
        onChange={(next) => onChange({ ...value, kind: next })}
      />
      {hasTransitionLength(kind) && (
        <NumberField
          label={t.transitionDuration}
          value={transitionSeconds(value?.durationSec)}
          step={TRANSITION_STEP_SECONDS}
          onChange={(durationSec) => onChange({ kind, durationSec })}
        />
      )}
      <p className="text-xs text-muted-foreground">{t.transitionHint}</p>
    </div>
  );
}
