import { describe, expect, test } from "bun:test";
import { deriveSegments } from "./segmentation";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";
import {
  CROSSFADE_FRAMES,
  FPS,
  MAX_GENERATED_FRAMES,
  secondsToFrames,
} from "./timing";

const THREE_MINUTES = 180;

function sumFrames(film: ReturnType<typeof filmWithScenes>): number {
  return deriveSegments(film).reduce(
    (sum, segment) => sum + segment.frameCount,
    0,
  );
}

describe("deriveSegments", () => {
  test("a short Scene becomes one Segment", () => {
    expect(deriveSegments(filmWithScenes([5]))).toHaveLength(1);
  });

  test("Segments add up to the exact Film length", () => {
    const film = filmWithScenes([47.3, 61.9, 70.8]);
    expect(sumFrames(film)).toBe(secondsToFrames(THREE_MINUTES));
  });

  test("a three minute Scene splits into Segments H3 can render", () => {
    const segments = deriveSegments(filmWithScenes([THREE_MINUTES]));
    expect(
      segments.every(
        (segment) => segment.generatedFrames <= MAX_GENERATED_FRAMES,
      ),
    ).toBe(true);
  });

  test("each Segment knows its part of the Scene", () => {
    const parts = deriveSegments(filmWithScenes([30, 5])).map(
      (segment) => segment.scenePart,
    );
    expect(parts).toEqual([
      { index: 0, count: 3 },
      { index: 1, count: 3 },
      { index: 2, count: 3 },
      { index: 0, count: 1 },
    ]);
  });

  test("a long Scene without breaks splits into equal pieces", () => {
    const lengths = deriveSegments(filmWithScenes([30])).map(
      (segment) => segment.frameCount,
    );
    expect(lengths).toEqual([240, 240, 240]);
  });

  test("only the first Segment has no crossfade head", () => {
    const overlaps = deriveSegments(filmWithScenes([10, 10])).map(
      (segment) => segment.headOverlapFrames,
    );
    expect(overlaps).toEqual([0, CROSSFADE_FRAMES]);
  });

  test("generated frames are on the 17n+5 grid", () => {
    const segments = deriveSegments(filmWithScenes([7, 13, 2]));
    expect(
      segments.every((segment) => (segment.generatedFrames - 5) % 17 === 0),
    ).toBe(true);
  });

  test("no Segment Boundary falls inside a Dialogue Line", () => {
    const base = withCharacter(filmWithScenes([30]), "Jonas");
    const speaker = base.characters[0]?.id ?? "";
    const film = updateScene(base, 0, {
      dialogueLines: [dialogueLine(speaker, 13, 17)],
    });
    const boundaries = deriveSegments(film).map(
      (segment) => segment.filmStartFrame,
    );
    const lineFrames = { start: 13 * FPS, end: 17 * FPS };
    expect(
      boundaries.some(
        (frame) => frame > lineFrames.start && frame < lineFrames.end,
      ),
    ).toBe(false);
  });

  test("a Segment Boundary prefers the end of a Dialogue Line", () => {
    const base = withCharacter(filmWithScenes([20]), "Jonas");
    const speaker = base.characters[0]?.id ?? "";
    const film = updateScene(base, 0, {
      dialogueLines: [dialogueLine(speaker, 6, 9)],
    });
    expect(deriveSegments(film)[1]?.filmStartFrame).toBe(9 * FPS);
  });

  test("the first Segment of a Scene with a start image opens on it", () => {
    const film = updateScene(filmWithScenes([5, 5]), 1, {
      startImageId: "image-1",
    });
    expect(deriveSegments(film).map((segment) => segment.start)).toEqual([
      "text",
      "sceneImage",
    ]);
  });

  test("later Segments continue from the previous one", () => {
    const starts = deriveSegments(filmWithScenes([20])).map(
      (segment) => segment.start,
    );
    expect(starts).toEqual(["text", "previousSegment"]);
  });

  test("dialogue frames are counted from the Segment start", () => {
    const base = withCharacter(filmWithScenes([20]), "Jonas");
    const speaker = base.characters[0]?.id ?? "";
    const film = updateScene(base, 0, {
      dialogueLines: [dialogueLine(speaker, 13, 15)],
    });
    const second = deriveSegments(film)[1];
    expect(second?.dialogueLines[0]?.startFrame).toBe(
      13 * FPS - (second?.filmStartFrame ?? 0),
    );
  });
});

describe("Scene transitions in Segments", () => {
  const ONE_SECOND_CROSSFADE = { kind: "crossfade", durationSec: 1 } as const;

  test("the Film's first Segment has no join", () => {
    expect(deriveSegments(filmWithScenes([5, 5]))[0]?.join).toBeUndefined();
  });

  test("a Scene's crossfade length becomes the head overlap of its first Segment", () => {
    const film = updateScene(filmWithScenes([5, 5]), 1, {
      transition: ONE_SECOND_CROSSFADE,
    });
    expect(deriveSegments(film)[1]?.headOverlapFrames).toBe(FPS);
  });

  test("a cut into a Scene renders no head overlap", () => {
    const film = updateScene(filmWithScenes([5, 5]), 1, {
      transition: { kind: "cut" },
    });
    expect(deriveSegments(film)[1]?.headOverlapFrames).toBe(0);
  });

  test("later parts of a Scene still join seamlessly", () => {
    const film = updateScene(filmWithScenes([5, 30]), 1, {
      transition: { kind: "cut" },
    });
    expect(deriveSegments(film)[2]?.headOverlapFrames).toBe(CROSSFADE_FRAMES);
  });

  test("a long crossfade still fits H3's frame limit", () => {
    const film = updateScene(filmWithScenes([5, 60]), 1, {
      transition: ONE_SECOND_CROSSFADE,
    });
    expect(
      deriveSegments(film).every(
        (segment) => segment.generatedFrames <= MAX_GENERATED_FRAMES,
      ),
    ).toBe(true);
  });

  test("a cut into a Scene starts from text, not from the previous frame", () => {
    const film = updateScene(filmWithScenes([5, 5]), 1, {
      transition: { kind: "cut" },
    });
    expect(deriveSegments(film)[1]?.start).toBe("text");
  });

  test("a later part of a Scene after a cut still continues its previous part", () => {
    const film = updateScene(filmWithScenes([5, 30]), 1, {
      transition: { kind: "cut" },
    });
    expect(deriveSegments(film)[2]?.start).toBe("previousSegment");
  });

  test("a fade through black into a Scene starts from the previous frame", () => {
    const film = updateScene(filmWithScenes([5, 5]), 1, {
      transition: { kind: "fadeThroughBlack", durationSec: 1 },
    });
    expect(deriveSegments(film)[1]?.start).toBe("previousSegment");
  });

  test("a late dialogue end does not leave a tiny tail Segment", () => {
    const base = withCharacter(filmWithScenes([15]), "Jonas");
    const speaker = base.characters[0]?.id ?? "";
    const film = updateScene(base, 0, {
      dialogueLines: [
        {
          id: "line-1",
          startSec: 9,
          endSec: 13,
          speakerId: speaker,
          text: "Labas",
          language: "lt",
          tone: "neutral",
        },
      ],
    });
    const lengths = deriveSegments(film).map(
      (segment) => segment.frameCount,
    );
    expect(lengths).toEqual([180, 180]);
  });

  test("transitions do not change the Film length", () => {
    const film = updateScene(filmWithScenes([47.3, 61.9, 70.8]), 1, {
      transition: { kind: "fadeThroughBlack", durationSec: 1 },
    });
    expect(sumFrames(film)).toBe(secondsToFrames(THREE_MINUTES));
  });
});
