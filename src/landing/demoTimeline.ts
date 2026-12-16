import type { CameraMove, Film, Scene, TimedItem } from "@/domain/schema";
import { isVoiceover } from "@/domain/segmentContext";
import { stackInLanes } from "@/domain/trackLanes";
import { transitionLabel } from "@/components/editor/transitionLabels";
import { translate as t } from "@/i18n/translate";

/** The row kinds of the editor Timeline; each kind keeps the editor's color. */
export type DemoRowKind = "scenes" | "camera" | "dialogue" | "sounds" | "music";

export interface DemoBlock extends TimedItem {
  label: string;
  /** Row lane from 0, for items that overlap on one row (sounds, music). */
  lane: number;
  /** A voiceover line: heard, but no lips move. */
  voiceover?: boolean;
}

export interface DemoRow {
  kind: DemoRowKind;
  label: string;
  laneCount: number;
  blocks: DemoBlock[];
}

/** A read-only copy of a Film's Timeline, in Film seconds, for the landing page demo. */
export interface DemoTimeline {
  durationSec: number;
  rows: DemoRow[];
}

type LabeledItem = TimedItem & Omit<DemoBlock, keyof TimedItem | "lane">;

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function cameraLabel(move: CameraMove): string {
  return `${capitalize(move.shotType)} · ${move.movement}`;
}

/** "The counter · cut": a Scene after the first also names a visible join to the one before. */
function joinedSceneLabel(scene: Scene): string {
  const kind = scene.transition?.kind ?? "seamless";
  if (kind === "seamless") {
    return scene.title;
  }
  return `${scene.title} · ${transitionLabel(kind).toLowerCase()}`;
}

function shifted<T extends TimedItem>(item: T, offsetSec: number): T {
  return {
    ...item,
    startSec: item.startSec + offsetSec,
    endSec: item.endSec + offsetSec,
  };
}

function rowOf(
  kind: DemoRowKind,
  label: string,
  items: readonly LabeledItem[],
): DemoRow {
  const { laneOf, laneCount } = stackInLanes(items);
  return {
    kind,
    label,
    laneCount: Math.max(1, laneCount),
    blocks: items.map((item) => ({ ...item, lane: laneOf.get(item.id) ?? 0 })),
  };
}

/** Every Scene item in Film seconds, with the Scene it came from. */
function sceneItems(film: Film) {
  let offsetSec = 0;
  return film.scenes.map((scene) => {
    const startSec = offsetSec;
    offsetSec += scene.durationSec;
    const move = <T extends TimedItem>(items: readonly T[]) =>
      items.map((item) => shifted(item, startSec));
    return {
      scene,
      startSec,
      cameraMoves: move(scene.cameraMoves),
      dialogueLines: move(scene.dialogueLines),
      sounds: move(scene.sounds),
    };
  });
}

/**
 * Turns a Film into the rows of the landing page demo: Scenes, Camera, one Dialogue row per
 * speaking Character, Sounds and Music, the same rows and order as the editor Timeline.
 */
export function buildDemoTimeline(film: Film): DemoTimeline {
  const scenes = sceneItems(film);
  const lines = scenes.flatMap((scene) => scene.dialogueLines);
  const sounds = scenes.flatMap((scene) => scene.sounds);
  const speakerRows = film.characters
    .map((speaker) =>
      rowOf(
        "dialogue",
        speaker.name,
        lines
          .filter((line) => line.speakerId === speaker.id)
          .map((line) => ({
            ...line,
            label: `“${line.text}”`,
            voiceover: isVoiceover(film, line),
          })),
      ),
    )
    .filter((row) => row.blocks.length > 0);
  const music = [
    ...(film.music ?? []),
    ...sounds.filter((sound) => sound.kind === "music"),
  ];
  return {
    durationSec: film.durationSec,
    rows: [
      rowOf(
        "scenes",
        t.landingTimelineScenes,
        scenes.map(({ scene, startSec }, index) => ({
          id: scene.id,
          startSec,
          endSec: startSec + scene.durationSec,
          label: index === 0 ? scene.title : joinedSceneLabel(scene),
        })),
      ),
      rowOf(
        "camera",
        t.landingTimelineCamera,
        scenes
          .flatMap((scene) => scene.cameraMoves)
          .map((move) => ({ ...move, label: cameraLabel(move) })),
      ),
      ...speakerRows,
      rowOf(
        "sounds",
        t.landingTimelineSounds,
        sounds
          .filter((sound) => sound.kind !== "music")
          .map((sound) => ({ ...sound, label: sound.description })),
      ),
      rowOf(
        "music",
        t.landingTimelineMusic,
        music.map((piece) => ({ ...piece, label: piece.description })),
      ),
    ].filter((row) => row.blocks.length > 0),
  };
}

export function isPlayingAt(block: TimedItem, sec: number): boolean {
  return block.startSec <= sec && sec < block.endSec;
}

/**
 * The Film second shown at `mediaSec` of the rendered video. Joins between clips make the video
 * a little shorter or longer than the Film, so the time is scaled, not copied.
 */
export function filmSecondsAt(
  mediaSec: number,
  mediaDurationSec: number,
  filmDurationSec: number,
): number {
  if (!(mediaDurationSec > 0)) {
    return Math.min(mediaSec, filmDurationSec);
  }
  return (mediaSec / mediaDurationSec) * filmDurationSec;
}

/** The video second for Film second `filmSec`; the reverse of `filmSecondsAt`. */
export function mediaSecondsAt(
  filmSec: number,
  mediaDurationSec: number,
  filmDurationSec: number,
): number {
  if (!(mediaDurationSec > 0)) {
    return filmSec;
  }
  return (filmSec / filmDurationSec) * mediaDurationSec;
}
