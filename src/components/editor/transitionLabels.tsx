import { BlendIcon, Link2Icon, MoonIcon, ScissorsIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { SceneTransition, SceneTransitionKind } from "@/domain/schema";
import {
  hasTransitionLength,
  transitionSeconds,
} from "@/domain/sceneTransition";
import { translate as t, withParams } from "@/i18n/translate";

export function transitionLabel(kind: SceneTransitionKind): string {
  const labels: Record<SceneTransitionKind, string> = {
    seamless: t.transitionSeamless,
    cut: t.transitionCut,
    crossfade: t.transitionCrossfade,
    fadeThroughBlack: t.transitionFadeThroughBlack,
  };
  return labels[kind];
}

export function TransitionIcon({
  kind,
  className,
}: {
  kind: SceneTransitionKind;
  className?: string;
}): ReactNode {
  const icons: Record<SceneTransitionKind, typeof ScissorsIcon> = {
    seamless: Link2Icon,
    cut: ScissorsIcon,
    crossfade: BlendIcon,
    fadeThroughBlack: MoonIcon,
  };
  const Icon = icons[kind];
  return <Icon aria-hidden="true" className={className} />;
}

/** "Crossfade, 0.5 s": the kind, and its length when it has one. */
export function transitionSummary(transition: SceneTransition | undefined) {
  const kind = transition?.kind ?? "seamless";
  if (!hasTransitionLength(kind)) return transitionLabel(kind);
  return withParams(t.transitionSummary, {
    kind: transitionLabel(kind),
    seconds: transitionSeconds(transition?.durationSec),
  });
}
