import { describe, expect, test } from "bun:test";
import {
  asSentence,
  cameraMotion,
  inSentence,
  spokenText,
  timestamp,
  tonePhrase,
  voicePhrase,
} from "./phrases";

describe("timestamp", () => {
  test("pads minutes and seconds", () => {
    expect(timestamp(3.5)).toBe("00:03.500");
  });

  test("counts whole minutes", () => {
    expect(timestamp(75.25)).toBe("01:15.250");
  });

  test("zero is the clip start", () => {
    expect(timestamp(0)).toBe("00:00.000");
  });
});

describe("cameraMotion", () => {
  test("normal amplitude and speed are left out", () => {
    expect(
      cameraMotion({
        movement: "pan left",
        amplitude: "normal",
        speed: "normal",
      }),
    ).toBe("pans left");
  });

  test("amplitude and speed follow the motion type", () => {
    expect(
      cameraMotion({ movement: "push in", amplitude: "small", speed: "slow" }),
    ).toBe("pushes in with small amplitude at slow speed");
  });

  test("a static shot has no amplitude or speed", () => {
    expect(
      cameraMotion({ movement: "static", amplitude: "large", speed: "fast" }),
    ).toBe("holds a static shot");
  });
});

describe("text helpers", () => {
  test("a sentence gets a capital and one full stop", () => {
    expect(asSentence("rain on the window..")).toBe("Rain on the window.");
  });

  test("an empty sentence stays empty", () => {
    expect(asSentence("  ")).toBe("");
  });

  test("a leading article is lowercased inside a sentence", () => {
    expect(inSentence("A cozy restaurant.")).toBe("a cozy restaurant");
  });

  test("a name keeps its capital inside a sentence", () => {
    expect(inSentence("Vilnius old town")).toBe("Vilnius old town");
  });

  test("spoken words get a final mark only when they have none", () => {
    expect(spokenText("Labas, Marija")).toBe("Labas, Marija.");
  });

  test("spoken words that end with a question keep it", () => {
    expect(spokenText("Kaip sekasi?")).toBe("Kaip sekasi?");
  });

  test("a voice gets an article and the noun voice", () => {
    expect(voicePhrase("deep, raspy")).toBe("a deep, raspy voice");
  });

  test("a voice that starts with a vowel takes an", () => {
    expect(voicePhrase("airy voice")).toBe("an airy voice");
  });

  test("a tone that starts with a vowel takes an", () => {
    expect(tonePhrase("annoyed")).toBe("an annoyed tone");
  });

  test("a tone that already names the tone is kept", () => {
    expect(tonePhrase("a calm tone")).toBe("a calm tone");
  });
});
