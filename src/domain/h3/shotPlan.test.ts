import { describe, expect, test } from "bun:test";
import { planShots } from "./shotPlan";
import { cameraMove, line, segmentContext } from "./testContext";

const CUT_AT_FOUR = [cameraMove(0), cameraMove(4, { shotType: "close-up" })];

function sound(fromSec: number, toSec: number) {
  return {
    fromSec,
    toSec,
    description: "a door slams",
    kind: "ambient" as const,
  };
}

describe("planShots", () => {
  test("a Segment without camera moves is one shot", () => {
    expect(planShots(segmentContext())).toHaveLength(1);
  });

  test("a new shot type is a cut", () => {
    const shots = planShots(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(4, { shotType: "close-up" })],
      }),
    );
    expect(shots.map((shot) => shot.startSec)).toEqual([0, 4]);
  });

  test("a new movement with the same shot type stays in the shot", () => {
    const shots = planShots(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(4, { movement: "pan left" })],
      }),
    );
    expect(shots[0]?.cameraMoves).toHaveLength(2);
  });

  test("a shot type change right at the clip start is not a cut", () => {
    const shots = planShots(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(0.2, { shotType: "close-up" })],
      }),
    );
    expect(shots).toHaveLength(1);
  });

  test("a line goes to the shot where it starts", () => {
    const shots = planShots(
      segmentContext({
        cameraMoves: [cameraMove(0), cameraMove(4, { shotType: "close-up" })],
        dialogueLines: [line("Jonas", 5)],
      }),
    );
    expect(shots[1]?.dialogueLines).toHaveLength(1);
  });

  test("a line still spoken at the cut is carried into the next shot", () => {
    const shots = planShots(
      segmentContext({
        cameraMoves: CUT_AT_FOUR,
        dialogueLines: [line("Jonas", 3, { toSec: 5 })],
      }),
    );
    expect(shots[1]?.carriedLines).toHaveLength(1);
  });

  test("a line that ends right at the cut is not carried", () => {
    const shots = planShots(
      segmentContext({
        cameraMoves: CUT_AT_FOUR,
        dialogueLines: [line("Jonas", 2, { toSec: 4 })],
      }),
    );
    expect(shots[1]?.carriedLines).toHaveLength(0);
  });

  test("a short sound goes to the shot where it starts", () => {
    const shots = planShots(
      segmentContext({ cameraMoves: CUT_AT_FOUR, sounds: [sound(5, 6)] }),
    );
    expect(shots[1]?.soundEvents).toHaveLength(1);
  });

  test("a sound that lasts the whole clip is no shot event", () => {
    const shots = planShots(
      segmentContext({ cameraMoves: CUT_AT_FOUR, sounds: [sound(0, 10)] }),
    );
    expect(shots.flatMap((shot) => shot.soundEvents)).toHaveLength(0);
  });

  test("the last shot ends with the clip", () => {
    const shots = planShots(segmentContext({ cameraMoves: CUT_AT_FOUR }));
    expect(shots.map((shot) => shot.endSec)).toEqual([4, 10]);
  });
});
