import { describe, expect, test } from "bun:test";
import { FIRST_FRAME_INSTRUCTION } from "./h3/basePrompt";
import { cameraMove, character, line, segmentContext } from "./h3/testContext";
import { buildTemplatePrompt } from "./promptTemplate";

function sections(prompt: string): string[] {
  return prompt.split("\n\n").map((section) => section.split(":")[0] ?? "");
}

describe("H3 base prompt", () => {
  test("a text start gives the three T2VA fields", () => {
    expect(sections(buildTemplatePrompt(segmentContext()))).toEqual([
      "integrated_multimodal_description",
      "overall_soundscape",
      "non_diegetic_music",
    ]);
  });

  test("a continued Segment opens with the I2VA instruction", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({ start: "previousSegment", hasPreviousClip: true }),
    );
    expect(prompt.split("\n\n")[0]).toBe(FIRST_FRAME_INSTRUCTION);
  });

  test("a Scene start image also opens with the I2VA instruction", () => {
    const prompt = buildTemplatePrompt(segmentContext({ start: "sceneImage" }));
    expect(prompt.startsWith(FIRST_FRAME_INSTRUCTION)).toBe(true);
  });

  test("the Style opens the first shot", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        style: "Anime style",
        cameraMoves: [cameraMove(0, { shotType: "wide" })],
      }),
    );
    expect(prompt).toContain(
      "[Shot 1] Anime style, a wide shot frames the scene.",
    );
  });

  test("the Scene description follows the framing word for word", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        sceneDescription: "Moteris įeina į restoraną ir atsisėda",
      }),
    );
    expect(prompt).toContain(
      "[Shot 1] The shot frames the scene. Moteris įeina į restoraną ir atsisėda.",
    );
  });

  test("a later part of the Scene carries its action slice, framed as continuing", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        sceneDescription:
          "Moteris įeina į restoraną. Ji atsisėda prie lango ir užsisako kavos.",
        scenePart: { index: 1, count: 2 },
        sceneStartSec: 5,
        sceneEndSec: 10,
        start: "previousSegment",
        hasPreviousClip: true,
      }),
    );
    expect(prompt).toContain("final part of the scene action");
    expect(prompt).toContain("Ji atsisėda prie lango");
    expect(prompt).toContain("must not repeat");
  });

  test("the opening part does not complete later beats early", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        sceneDescription:
          "Moteris įeina į restoraną. Ji atsisėda prie lango ir užsisako kavos.",
        scenePart: { index: 0, count: 2 },
        sceneStartSec: 0,
        sceneEndSec: 5,
      }),
    );
    expect(prompt).toContain("opening part of the scene action");
    expect(prompt).toContain("do not complete later beats yet");
  });

  test("dialogue carries its start time in the clip", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({ dialogueLines: [line("Jonas", 4)] }),
    );
    expect(prompt).toContain("At 00:04.000, Jonas (S1) says");
  });

  test("continuing music and ambience say they do not restart", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        scenePart: { index: 1, count: 2 },
        sceneStartSec: 5,
        sceneEndSec: 10,
        start: "previousSegment",
        hasPreviousClip: true,
        sounds: [
          {
            fromSec: 0,
            toSec: 5,
            description: "rain on the window",
            kind: "ambient",
          },
          {
            fromSec: 0,
            toSec: 5,
            description: "slow solo piano",
            kind: "music",
          },
        ],
      }),
    );
    expect(prompt).toContain("without a break or restart");
    expect(prompt).toContain("mid-phrase and without restarting");
  });

  test("the Ref2VA description of the Scene follows the first shot framing", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        continuityMode: "reference",
        start: "sceneImage",
        sceneDescription: "A woman enters the restaurant",
      }),
    );
    expect(prompt).toContain(
      "The shot begins from <Picture 1>. A woman enters the restaurant.",
    );
  });

  test("the Ref2VA first frame definition carries no description", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        continuityMode: "reference",
        start: "sceneImage",
        sceneDescription: "A woman enters the restaurant",
      }),
    );
    expect(prompt).toContain("<Picture 1> is the first frame of [Shot 1].\n");
  });

  test("a cut carries its time", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(3.5, { shotType: "close-up" })],
      }),
    );
    expect(prompt).toContain(
      "[Shot 2] At 00:03.500, the camera cuts to a close-up.",
    );
  });

  test("dialogue keeps its language, words and punctuation inside d tags", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        characters: [character("Jonas")],
        dialogueLines: [
          line("Jonas", 1, { text: "Labas, Marija", tone: "calm" }),
        ],
      }),
    );
    expect(prompt).toContain(
      "Jonas (S1) says in a calm tone: <d>[Lithuanian] Labas, Marija</d>",
    );
  });

  test("a tone that starts with a vowel takes an", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({ dialogueLines: [line("Jonas", 1, { tone: "angry" })] }),
    );
    expect(prompt).toContain("Jonas (S1) says in an angry tone:");
  });

  test("a cut names the Character who speaks in the new shot", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(3, { shotType: "close-up" })],
        dialogueLines: [line("Jonas", 4)],
      }),
    );
    expect(prompt).toContain("the camera cuts to a close-up of Jonas.");
  });

  test("Characters are introduced before the Scene's action", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        sceneDescription: "@[Jonas] opens the door",
        characters: [character("Jonas", { appearance: "grey coat" })],
      }),
    );
    expect(prompt).toContain(
      "Jonas, grey coat, is in the scene. Jonas opens the door.",
    );
  });

  test("a voice-only Character is never introduced as in the scene", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        characters: [character("Narrator", { offScreen: true })],
      }),
    );
    expect(prompt).not.toContain("Narrator is in the scene.");
  });

  test("a line spoken across a cut continues across it", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(3, { shotType: "close-up" })],
        dialogueLines: [line("Jonas", 2, { toSec: 4 })],
      }),
    );
    expect(prompt).toContain(
      "</d> The line continues seamlessly across the cut. [Shot 2]",
    );
  });

  test("the next shot carries the voice of a line spoken across the cut", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(3, { shotType: "close-up" })],
        dialogueLines: [line("Jonas", 2, { toSec: 4 })],
      }),
    );
    expect(prompt).toContain(
      "The voice of Jonas (S1) carries over from the previous shot.",
    );
  });

  test("a short sound is heard in the shot where it starts", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        sounds: [
          {
            fromSec: 4,
            toSec: 5,
            description: "a door slams",
            kind: "ambient",
          },
        ],
      }),
    );
    expect(prompt).toContain("At 00:04.000, a sound is heard: a door slams.");
  });

  test("a sound after a line is written after the line", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        dialogueLines: [line("Jonas", 1)],
        sounds: [
          {
            fromSec: 5,
            toSec: 6,
            description: "a door slams",
            kind: "ambient",
          },
        ],
      }),
    );
    expect(prompt.indexOf("a door slams")).toBeGreaterThan(
      prompt.indexOf("<d>[Lithuanian] Labas</d>"),
    );
  });

  test("a camera move after a line is written after the line", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(5, { movement: "push in" })],
        dialogueLines: [line("Jonas", 1)],
      }),
    );
    expect(prompt.indexOf("the camera pushes in")).toBeGreaterThan(
      prompt.indexOf("<d>[Lithuanian] Labas</d>"),
    );
  });

  test("a later camera move in the same shot is written with its time", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(5, { movement: "push in" })],
      }),
    );
    expect(prompt).toContain("At 00:05.000, the camera pushes in");
  });

  test("the voice is named at the first line of a speaker only", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        characters: [character("Jonas", { voice: "deep" })],
        dialogueLines: [line("Jonas", 1), line("Jonas", 4)],
      }),
    );
    expect(prompt.match(/with a deep voice/g)).toHaveLength(1);
  });

  test("speakers keep their IDs in the order they first speak", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        dialogueLines: [line("Marija", 1), line("Jonas", 3), line("Marija", 6)],
      }),
    );
    expect(prompt.match(/\w+ \(S\d\)/g)).toEqual([
      "Marija (S1)",
      "Jonas (S2)",
      "Marija (S1)",
    ]);
  });

  test("a voiceover line keeps the speaker's lips closed", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        dialogueLines: [line("Jonas", 1, { voiceover: true })],
      }),
    );
    expect(prompt).toContain(
      "Jonas (S1) says in an off-screen voiceover: <d>[Lithuanian] Labas</d> while Jonas's lips remain completely closed.",
    );
  });

  test("a voice-only speaker keeps everyone on screen silent", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        characters: [character("Narrator", { offScreen: true })],
        dialogueLines: [line("Narrator", 1, { voiceover: true })],
      }),
    );
    expect(prompt).toContain(
      "Narrator (S1) says in an off-screen voiceover: <d>[Lithuanian] Labas</d> while everyone on screen keeps their lips completely closed.",
    );
  });

  test("a Segment without dialogue says that nobody speaks", () => {
    expect(buildTemplatePrompt(segmentContext())).toContain("Nobody speaks.");
  });

  test("ambient sounds go to the soundscape", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        sounds: [
          {
            fromSec: 0,
            toSec: 10,
            description: "rain on the window",
            kind: "ambient",
          },
        ],
      }),
    );
    expect(prompt).toContain("overall_soundscape: Rain on the window.");
  });

  test("background music goes to non_diegetic_music", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        sounds: [
          {
            fromSec: 0,
            toSec: 10,
            description: "slow solo piano",
            kind: "music",
          },
        ],
      }),
    );
    expect(prompt).toContain("non_diegetic_music: Slow solo piano.");
  });

  test("without background music the field is N/A", () => {
    expect(buildTemplatePrompt(segmentContext())).toContain(
      "non_diegetic_music: N/A",
    );
  });
});

describe("H3 Ref2VA prompt", () => {
  const withReference = segmentContext({
    continuityMode: "reference",
    start: "previousSegment",
    scenePart: { index: 1, count: 2 },
    hasPreviousClip: true,
    characters: [
      character("Jonas"),
      character("Marija", { hasReferenceImage: true, appearance: "red coat" }),
    ],
    dialogueLines: [line("Marija", 1)],
  });

  test("reference mode gives the six Ref2VA sections", () => {
    expect(sections(buildTemplatePrompt(withReference))).toEqual([
      "subject_definitions",
      "summary",
      "retention_analysis",
      "detailed_description",
      "overall_soundscape",
      "non_diegetic_music",
    ]);
  });

  test("a Character with an image becomes a subject defined by its picture", () => {
    expect(buildTemplatePrompt(withReference)).toContain(
      "<Subject 1> is Marija in <Picture 1>, red coat.",
    );
  });

  test("a continued Segment names the previous clip as Video 1", () => {
    expect(buildTemplatePrompt(withReference)).toContain(
      "[video continuation + reference generation + audio reference] The target video continues the action of <Video 1>",
    );
  });

  test("a subject that speaks keeps both its label and its speaker ID", () => {
    expect(buildTemplatePrompt(withReference)).toContain(
      "<Subject 1> (S1) says",
    );
  });

  test("the Scene start image is Picture 1 and Character pictures follow", () => {
    const prompt = buildTemplatePrompt({
      ...withReference,
      start: "sceneImage",
    });
    expect(prompt).toContain("<Subject 1> is Marija in <Picture 2>");
  });

  test("the previous clip's sound is defined as Audio 1", () => {
    expect(buildTemplatePrompt(withReference)).toContain(
      "<Audio 1> is the synchronized audio track of <Video 1>.",
    );
  });

  test("a continued clip's sound is referenced, not copied", () => {
    expect(buildTemplatePrompt(withReference)).toContain(
      "<Audio 1>: reference - the ambience and music continue with the same sound, without copying the signal.",
    );
  });

  test("a Scene with its own start image keeps only the ambience of Audio 1", () => {
    const prompt = buildTemplatePrompt({
      ...withReference,
      start: "sceneImage",
    });
    expect(prompt).toContain(
      "<Audio 1>: weak_reference - only the general ambience is kept.",
    );
  });

  test("a Segment without a previous clip has no Audio 1", () => {
    const prompt = buildTemplatePrompt({
      ...withReference,
      start: "sceneImage",
      hasPreviousClip: false,
    });
    expect(prompt).not.toContain("<Audio 1>");
  });

  test("reference mode without any reference falls back to the base prompt", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({ continuityMode: "reference" }),
    );
    expect(prompt.startsWith("integrated_multimodal_description:")).toBe(true);
  });
});

describe("a new Scene that starts from the previous Scene's last frame", () => {
  const nextScene = segmentContext({
    start: "previousSegment",
    hasPreviousClip: true,
    sceneDescription: "Rūta runs out of the restaurant",
  });
  const sameSceneLater = segmentContext({
    start: "previousSegment",
    hasPreviousClip: true,
    scenePart: { index: 1, count: 2 },
  });

  test("the base prompt starts the new action from the last frame", () => {
    expect(buildTemplatePrompt(nextScene)).toContain(
      "It begins from <Picture 1>, the last frame of the previous scene, keeping the characters' appearance, clothing and the lighting; from there the action of this scene begins. Rūta runs out of the restaurant.",
    );
  });

  test("the base prompt does not ask to keep the old positions and motion", () => {
    expect(buildTemplatePrompt(nextScene)).not.toContain("positions");
  });

  test("a later part of the same Scene still continues the motion", () => {
    expect(buildTemplatePrompt(sameSceneLater)).toContain(
      "It continues seamlessly from <Picture 1>, keeping the characters' appearance, clothing, positions, lighting and motion.",
    );
  });

  test("the Ref2VA summary starts the next scene from Video 1", () => {
    expect(
      buildTemplatePrompt({ ...nextScene, continuityMode: "reference" }),
    ).toContain(
      "[video continuation + audio reference] The target video starts the next scene from the end of <Video 1>.",
    );
  });

  test("the Ref2VA prompt does not carry the previous scene's ambience", () => {
    expect(
      buildTemplatePrompt({ ...nextScene, continuityMode: "reference" }),
    ).toContain(
      "<Audio 1>: weak_reference - only the general sound texture is kept; the new scene has its own ambience.",
    );
  });

  test("the Ref2VA prompt keeps only the look of Video 1, not its action", () => {
    expect(
      buildTemplatePrompt({ ...nextScene, continuityMode: "reference" }),
    ).toContain(
      "<Video 1> (previous scene): fully_preserved - the characters' look, clothing and the lighting continue from its last frame; the action is new.",
    );
  });
});

describe("Character mentions in the template", () => {
  const mentioning = segmentContext({
    sceneDescription: "@[Rūta] runs out",
    characters: [character("Rūta", { hasReferenceImage: true })],
  });

  test("the base prompt writes a mention as the name", () => {
    expect(buildTemplatePrompt(mentioning)).toContain("Rūta runs out.");
  });

  test("the Ref2VA prompt writes a mention as the subject label", () => {
    expect(
      buildTemplatePrompt({ ...mentioning, continuityMode: "reference" }),
    ).toContain("<Subject 1> runs out.");
  });

  test("the Ref2VA prompt writes a Character without an image by name", () => {
    expect(
      buildTemplatePrompt({
        ...mentioning,
        continuityMode: "reference",
        start: "sceneImage",
        characters: [character("Rūta")],
      }),
    ).toContain("Rūta runs out.");
  });

  test("no mention marker is left in the prompt", () => {
    expect(buildTemplatePrompt(mentioning)).not.toContain("@[");
  });
});

describe("Ref2VA identity retention", () => {
  test("a subject keeps its body build and height, not only its face", () => {
    const prompt = buildTemplatePrompt(
      segmentContext({
        continuityMode: "reference",
        characters: [character("Rūta", { hasReferenceImage: true })],
      }),
    );
    expect(prompt).toContain(
      "Rūta's identity, face, hair, body build, height and clothing are retained.",
    );
  });
});
