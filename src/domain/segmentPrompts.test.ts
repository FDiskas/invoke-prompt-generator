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
