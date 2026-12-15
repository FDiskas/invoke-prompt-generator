import { describe, expect, test } from "bun:test";
import {
  addFilmMusic,
  createFilmMusic,
  filmMusicInClip,
  filmMusicOf,
  filmMusicSnapPoints,
  moveFilmMusic,
  resizeFilmMusic,
} from "./filmMusic";
import { resolveSegments } from "./segmentPrompts";
import { filmWithScenes } from "./testFilm";

function filmWithMusic(startSec = 0) {
  const film = filmWithScenes([10, 10]);
  const added = addFilmMusic(film, {
    ...createFilmMusic(film, startSec),
    description: "Slow string quartet",
  });
  return { film: added?.film ?? film, itemId: added?.itemId ?? "" };
}

describe("Film music", () => {
  test("new Film music plays to the end of the Film", () => {
    expect(filmMusicOf(filmWithMusic(5).film)[0]?.endSec).toBe(20);
  });

  test("Film music dropped at the very end is not added", () => {
    const film = filmWithScenes([10]);
    expect(addFilmMusic(film, createFilmMusic(film, 10))).toBeUndefined();
  });

  test("moving keeps Film music inside the Film", () => {
    const { film, itemId } = filmWithMusic(15);
    expect(filmMusicOf(moveFilmMusic(film, itemId, 18))[0]?.startSec).toBe(15);
  });

  test("Film music cannot grow past the end of the Film", () => {
    const { film, itemId } = filmWithMusic(5);
    expect(filmMusicOf(resizeFilmMusic(film, itemId, 40))[0]?.endSec).toBe(20);
  });

  test("Film music snaps to Scene starts and the Film end", () => {
    const film = filmWithScenes([10, 10]);
    expect(filmMusicSnapPoints(film)).toEqual([0, 10, 20]);
  });

  test("only the part inside a clip is given, from the clip start", () => {
    const { film } = filmWithMusic(5);
    expect(filmMusicInClip(film, { startSec: 0, endSec: 8 })).toEqual([
      { fromSec: 5, toSec: 8, description: "Slow string quartet" },
    ]);
  });

  test("Film music reaches the Segments of every Scene it covers", () => {
    const prompts = resolveSegments(filmWithMusic(0).film).map(
      (resolved) => resolved.prompt,
    );
    expect(prompts[0]).toContain("non_diegetic_music: Slow string quartet.");
    expect(
      prompts
        .slice(1)
        .every((prompt) =>
          prompt.includes("The same music continues from the previous clip"),
        ),
    ).toBe(true);
  });
});
