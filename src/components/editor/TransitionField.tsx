import { ChoiceField, NumberField } from "@/components/form/fields";
import { SCENE_TRANSITIONS, type SceneTransition } from "@/domain/schema";
import {
  hasTransitionLength,
  transitionSeconds,
} from "@/domain/sceneTransition";
import { translate as t } from "@/i18n/translate";
import { TransitionIcon, transitionLabel } from "./transitionLabels";

const TRANSITION_STEP_SECONDS = 0.25;

interface TransitionFieldProps {
  value: SceneTransition | undefined;
  onChange: (transition: SceneTransition) => void;
}

/** How a Scene joins the previous one in the final Film, with a length for crossfades and fades. */
export function TransitionField({ value, onChange }: TransitionFieldProps) {
  const kind = value?.kind ?? "seamless";
  const choices = SCENE_TRANSITIONS.map((transition) => ({
    value: transition,
    label: transitionLabel(transition),
    icon: <TransitionIcon kind={transition} />,
  }));
  return (
    <div className="flex flex-col gap-2">
      <ChoiceField
        label={t.sceneTransition}
        value={kind}
        choices={choices}
        onChange={(next) => onChange({ ...value, kind: next })}
        hint={t.transitionHint}
      />
      {hasTransitionLength(kind) && (
        <NumberField
          label={t.transitionDuration}
          value={transitionSeconds(value?.durationSec)}
          step={TRANSITION_STEP_SECONDS}
          onChange={(durationSec) => onChange({ kind, durationSec })}
        />
      )}
    </div>
  );
}
