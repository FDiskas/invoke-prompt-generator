import { describe, expect, test } from "bun:test";
import { planShots } from "./shotPlan";
import { cameraMove, line, segmentContext } from "./testContext";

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
});
