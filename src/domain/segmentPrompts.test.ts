import { describe, expect, test } from "bun:test";
import { resolveSegments, withSegmentPrompt } from "./segmentPrompts";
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
    segmentIndex: 0,
    fingerprint: resolved?.fingerprint ?? "",
    text: "Saved prompt",
    editedByUser: true,
  });
  return { ...film, segmentPrompts };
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
      'says in Lithuanian, calm tone: "Labas, Marija"',
    );
  });
});
