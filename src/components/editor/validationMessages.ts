import type { Film } from "@/domain/schema";
import type { ResolvedSegment } from "@/domain/segmentPrompts";
import type { FilmNotice, ValidationIssue } from "@/domain/validation";
import { translate as t, withParams } from "@/i18n/translate";
import type { InvokeSetupIssue } from "@/invoke/invokeSetup";

function sceneTitle(film: Film, sceneId: string): string {
  return film.scenes.find((scene) => scene.id === sceneId)?.title ?? "?";
}

export function validationMessage(film: Film, issue: ValidationIssue): string {
  switch (issue.code) {
    case "noScenes":
      return t.issueNoScenes;
    case "durationMismatch":
      return withParams(t.issueDurationMismatch, {
        scenes: issue.scenesSec.toFixed(1),
        film: issue.filmSec.toFixed(1),
      });
    case "cameraOverlap":
      return withParams(t.issueCameraOverlap, {
        scene: sceneTitle(film, issue.sceneId),
      });
    case "dialogueOverlap":
      return withParams(t.issueDialogueOverlap, {
        scene: sceneTitle(film, issue.sceneId),
      });
    case "dialogueTooLong":
      return withParams(t.issueDialogueTooLong, {
        scene: sceneTitle(film, issue.sceneId),
      });
    case "dialogueEmpty":
      return withParams(t.issueDialogueEmpty, {
        scene: sceneTitle(film, issue.sceneId),
      });
    case "unknownSpeaker":
      return withParams(t.issueUnknownSpeaker, {
        scene: sceneTitle(film, issue.sceneId),
      });
    case "itemOutsideScene":
      return withParams(t.issueItemOutsideScene, {
        scene: sceneTitle(film, issue.sceneId),
      });
    case "referenceModeNeedsReference":
      return t.issueReferenceModeNeedsReference;
  }
}

export function invokeSetupMessage(issue: InvokeSetupIssue): string {
  switch (issue.code) {
    case "invokeUnreachable":
      return t.issueInvokeUnreachable;
    case "invokeNoMainModel":
      return issue.available === 0
        ? t.issueInvokeNoMainModelInstalled
        : t.issueInvokeNoMainModel;
    case "invokeNoRef2vaTransformer":
      return issue.available === 0
        ? t.issueInvokeNoRef2vaTransformerInstalled
        : t.issueInvokeNoRef2vaTransformer;
    case "invokeNoTurboLora":
      return t.issueInvokeNoTurboLora;
    case "invokeLoraMissing":
      return withParams(t.issueInvokeLoraMissing, { name: issue.name });
  }
}

export function stalePromptMessage({
  segment,
  context,
}: ResolvedSegment): string {
  return withParams(t.issueStalePrompt, {
    number: segment.index + 1,
    scene: context.sceneTitle,
  });
}

export function filmNoticeMessage(notice: FilmNotice): string {
  return withParams(t.issueCharacterImagesUnused, {
    names: notice.names.join(", "),
  });
}
