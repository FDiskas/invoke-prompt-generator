import { describe, expect, test } from "bun:test";
import type { Film } from "./schema";
import {
  type ResolvedSegment,
  resolveSegments,
  segmentKey,
  withoutSegmentPrompt,
  withSegmentPrompt,
} from "./segmentPrompts";
import {
  dialogueLine,
  filmWithScenes,
  updateScene,
  withCharacter,
} from "./testFilm";

function filmWithSavedPrompt() {
  const film = filmWithScenes([5]);
  const [resolved] = resolveSegments(film);
  const segmentPrompts = withSegmentPrompt(film, {
    sceneId: film.scenes[0]?.id ?? "",
    scenePart: 0,
    fingerprint: resolved?.fingerprint ?? "",
    text: "Saved prompt",
    editedByUser: true,
  });
  return { ...film, segmentPrompts };
}

const TEN_SECONDS = 10;
/** Longer than one Segment, so the Scene splits into two. */
const TWO_SEGMENT_SECONDS = 20;

/** Four short Scenes; each description names its Scene, for example "Scene 3 action". */
function fourDescribedScenes(): Film {
  const film = filmWithScenes([
    TEN_SECONDS,
    TEN_SECONDS,
    TEN_SECONDS,
    TEN_SECONDS,
  ]);
  return {
    ...film,
    scenes: film.scenes.map((scene) => ({
      ...scene,
      description: `${scene.title} action`,
    })),
  };
}

/** Four described Scenes with a prompt saved for every Segment, as "Write prompts with AI" does. */
function fourScenesWithSavedPrompts(): Film {
  const film = fourDescribedScenes();
  return resolveSegments(film).reduce(
    (saved, resolved) => ({
      ...saved,
      segmentPrompts: withSegmentPrompt(saved, {
        ...segmentKey(resolved.segment),
        fingerprint: resolved.fingerprint,
        text: `Prompt of ${resolved.context.sceneTitle}`,
        editedByUser: false,
      }),
    }),
    film,
  );
}

function promptsOfScene(
  segments: readonly ResolvedSegment[],
  sceneTitle: string,
): string[] {
  return segments
    .filter((resolved) => resolved.context.sceneTitle === sceneTitle)
    .map((resolved) => resolved.prompt);
}

describe("resolveSegments", () => {
  test("a Segment without a saved prompt uses the template", () => {
    expect(resolveSegments(filmWithScenes([5]))[0]?.status).toBe("template");
  });

  test("a saved prompt for unchanged content is current", () => {
    expect(resolveSegments(filmWithSavedPrompt())[0]?.status).toBe("current");
  });

  test("a Timeline change makes the saved prompt stale", () => {
    const film = updateScene(filmWithSavedPrompt(), 0, {
      description: "A rainy street",
    });
    expect(resolveSegments(film)[0]?.status).toBe("stale");
  });

  test("a stale prompt keeps the user's text", () => {
    const film = updateScene(filmWithSavedPrompt(), 0, {
      description: "A rainy street",
    });
    expect(resolveSegments(film)[0]?.prompt).toBe("Saved prompt");
  });

  test("the template quotes dialogue in its original language", () => {
    const base = withCharacter(filmWithScenes([5]), "Jonas");
    const speaker = base.characters[0]?.id ?? "";
    const line = { ...dialogueLine(speaker, 1, 3), text: "Labas, Marija" };
    const film = updateScene(base, 0, {
      characterIds: [speaker],
      dialogueLines: [line],
    });
    expect(resolveSegments(film)[0]?.prompt).toContain(
      "<d>[Lithuanian] Labas, Marija.</d>",
    );
  });

  test("the template opens the first shot with the Film Style", () => {
    const film = { ...filmWithScenes([5]), style: "Anime style" };
    expect(resolveSegments(film)[0]?.prompt).toContain(
      "[Shot 1] Anime style, ",
    );
  });

  test("the template uses the Scene Style when the Scene sets one", () => {
    const film = updateScene(
      { ...filmWithScenes([5]), style: "Anime style" },
      0,
      { style: "Vintage film, 16mm grain" },
    );
    expect(resolveSegments(film)[0]?.prompt).toContain(
      "[Shot 1] Vintage film, 16mm grain, ",
    );
  });

  test("a Style change makes the saved prompt stale", () => {
    const film = { ...filmWithSavedPrompt(), style: "Anime style" };
    expect(resolveSegments(film)[0]?.status).toBe("stale");
  });

  test("an empty Film Style keeps the saved prompt current", () => {
    const film = { ...filmWithSavedPrompt(), style: "" };
    expect(resolveSegments(film)[0]?.status).toBe("current");
  });
});

describe("saved prompts stay with their Scene", () => {
  test("a Scene keeps its prompt when an earlier Scene gains a Segment", () => {
    const film = updateScene(fourScenesWithSavedPrompts(), 1, {
      durationSec: TWO_SEGMENT_SECONDS,
    });
    expect(promptsOfScene(resolveSegments(film), "Scene 3")).toEqual([
      "Prompt of Scene 3",
    ]);
  });

  test("the new Segment of a longer Scene starts from the template", () => {
    const film = updateScene(fourScenesWithSavedPrompts(), 1, {
      durationSec: TWO_SEGMENT_SECONDS,
    });
    const parts = resolveSegments(film).filter(
      (resolved) => resolved.context.sceneTitle === "Scene 2",
    );
    expect(parts.map((resolved) => resolved.status)).toEqual([
      "stale",
      "template",
    ]);
  });

  test("a Scene keeps its prompt when an earlier Scene is removed", () => {
    const film = fourScenesWithSavedPrompts();
    const withoutFirst = { ...film, scenes: film.scenes.slice(1) };
    expect(promptsOfScene(resolveSegments(withoutFirst), "Scene 3")).toEqual([
      "Prompt of Scene 3",
    ]);
  });

  test("a Scene keeps its prompt when Scenes swap places", () => {
    const film = fourScenesWithSavedPrompts();
    const [first, second, ...rest] = film.scenes;
    const swapped = {
      ...film,
      scenes: [second, first, ...rest].filter((scene) => scene !== undefined),
    };
    expect(promptsOfScene(resolveSegments(swapped), "Scene 1")).toEqual([
      "Prompt of Scene 1",
    ]);
  });

  test("saving a prompt replaces only the prompt of the same Segment", () => {
    const film = fourScenesWithSavedPrompts();
    const segmentPrompts = withSegmentPrompt(film, {
      sceneId: film.scenes[2]?.id ?? "",
      scenePart: 0,
      fingerprint: "",
      text: "Rewritten",
      editedByUser: true,
    });
    expect(
      resolveSegments({ ...film, segmentPrompts }).map(
        (resolved) => resolved.prompt,
      ),
    ).toEqual([
      "Prompt of Scene 1",
      "Prompt of Scene 2",
      "Rewritten",
      "Prompt of Scene 4",
    ]);
  });

  test("a reset Segment falls back to the template", () => {
    const film = fourScenesWithSavedPrompts();
    const key = { sceneId: film.scenes[2]?.id ?? "", scenePart: 0 };
    const segmentPrompts = withoutSegmentPrompt(film, key);
    expect(
      resolveSegments({ ...film, segmentPrompts }).map(
        (resolved) => resolved.status,
      ),
    ).toEqual(["current", "current", "template", "current"]);
  });
});

describe("the template carries each Scene's description", () => {
  test("every Scene's first Segment contains that Scene's description", () => {
    const prompts = resolveSegments(fourDescribedScenes()).map(
      (resolved) => resolved.prompt,
    );
    expect(
      prompts.map((prompt, index) =>
        prompt.includes(`Scene ${index + 1} action.`),
      ),
    ).toEqual([true, true, true, true]);
  });

  test("a Segment contains no other Scene's description", () => {
    const [, , third] = resolveSegments(fourDescribedScenes());
    expect(third?.prompt.match(/Scene \d action/g)).toEqual(["Scene 3 action"]);
  });

  test("a Scene with a start image keeps its description in reference mode", () => {
    const film = updateScene(
      { ...fourDescribedScenes(), continuityMode: "reference" },
      2,
      { startImageId: "restaurant" },
    );
    expect(resolveSegments(film)[2]?.prompt).toContain("Scene 3 action.");
  });

  test("each Segment of a Scene carries its framed part of the action", () => {
    const film = updateScene(fourDescribedScenes(), 2, {
      durationSec: TWO_SEGMENT_SECONDS,
    });
    const parts = promptsOfScene(resolveSegments(film), "Scene 3");
    expect(parts[0]).toContain("opening part of the scene action");
    expect(parts[1]).toContain("final part of the scene action");
    expect(parts[1]).toContain("must not repeat");
  });
});
