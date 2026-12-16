import { describe, expect, test } from "bun:test";
import { createCharacter, createLora } from "@/domain/factories";
import type { Film } from "@/domain/schema";
import { resolveSegments } from "@/domain/segmentPrompts";
import { filmWithScenes, updateScene, withCharacter } from "@/domain/testFilm";
import { buildFilmWorkflow, type WorkflowAssets } from "./workflowBuilder";
import type { WorkflowJson } from "./workflowGraph";

const NO_INVOKE: WorkflowAssets = {
  invokeImageName: () => undefined,
  models: {},
};
const LORA_MODEL = {
  key: "k1",
  hash: "h1",
  name: "style",
  base: "minimax-h3",
  type: "lora",
};

function build(film: Film, assets: WorkflowAssets = NO_INVOKE): WorkflowJson {
  return buildFilmWorkflow(film, resolveSegments(film), assets);
}

function nodesOfType(workflow: WorkflowJson, type: string) {
  return workflow.nodes.filter((node) => node.data.type === type);
}

function seedNodes(workflow: WorkflowJson) {
  return nodesOfType(workflow, "integer").filter(
    (node) => node.data.label === "Seed",
  );
}

/** The "add" nodes feeding the seed of every Segment after the first. */
function segmentSeedSums(workflow: WorkflowJson) {
  return nodesOfType(workflow, "minimax_h3_denoise")
    .slice(1)
    .map((denoise) => {
      const [sumId] = sourcesInto(workflow, denoise.id, "seed");
      return workflow.nodes.find((node) => node.id === sumId);
    });
}

function sourcesInto(
  workflow: WorkflowJson,
  nodeId: string,
  field: string,
): string[] {
  return workflow.edges
    .filter((edge) => edge.target === nodeId && edge.targetHandle === field)
    .map((e) => e.source);
}

/** A one-Scene Film whose only LoRA is installed in Invoke. */
function filmWithKnownLora(): Film {
  return {
    ...filmWithScenes([5]),
    useTurboLora: false,
    loras: [{ ...createLora("style"), invokeModel: LORA_MODEL }],
  };
}

function loraFormFields(workflow: WorkflowJson) {
  return workflow.exposedFields.filter((field) => field.fieldName === "lora");
}

/** A one-Scene Film in reference mode whose Character has a reference image. */
function referenceFilm(sceneSeconds = 20): Film {
  const base = withCharacter(filmWithScenes([sceneSeconds]), "Jonas");
  const character = { ...base.characters[0]!, referenceImageId: "face" };
  return updateScene(
    { ...base, characters: [character], continuityMode: "reference" },
    0,
    { characterIds: [character.id] },
  );
}

function imageReferenceDetails(workflow: WorkflowJson): unknown[] {
  return nodesOfType(workflow, "minimax_h3_image_reference").map(
    (node) => node.data.inputs.detail?.value,
  );
}

describe("buildFilmWorkflow", () => {
  test("uses the workflow schema version Invoke v7 accepts", () => {
    expect(build(filmWithScenes([5])).meta.version).toBe("4.0.0");
  });

  test("every edge connects nodes that exist", () => {
    const workflow = build(filmWithScenes([20, 20]));
    const ids = new Set(workflow.nodes.map((node) => node.id));
    expect(
      workflow.edges.every(
        (edge) => ids.has(edge.source) && ids.has(edge.target),
      ),
    ).toBe(true);
  });

  test("every exposed field is a stored input of its node", () => {
    const workflow = build(filmWithScenes([20, 20]));
    const isStored = ({
      nodeId,
      fieldName,
    }: {
      nodeId: string;
      fieldName: string;
    }) =>
      workflow.nodes.some(
        (node) => node.id === nodeId && fieldName in node.data.inputs,
      );
    expect(workflow.exposedFields.every(isStored)).toBe(true);
  });

  test("renders one denoise per Segment", () => {
    const film = filmWithScenes([20, 20]);
    expect(nodesOfType(build(film), "minimax_h3_denoise")).toHaveLength(
      resolveSegments(film).length,
    );
  });

  test("a single Segment needs no concatenation", () => {
    expect(
      nodesOfType(build(filmWithScenes([5])), "video_concat"),
    ).toHaveLength(0);
  });

  test("several Segments are joined with a crossfade", () => {
    const [concat] = nodesOfType(
      build(filmWithScenes([10, 10])),
      "video_concat",
    );
    expect(concat?.data.inputs.transition?.value).toBe("crossfade");
  });

  test("frame chain mode extracts the last frame of every Segment but the last", () => {
    const film = filmWithScenes([20, 20]);
    const segments = resolveSegments(film).length;
    expect(nodesOfType(build(film), "video_frame_extract")).toHaveLength(
      segments - 1,
    );
  });

  test("a Segment longer than its grid length is trimmed", () => {
    expect(
      nodesOfType(build(filmWithScenes([5])), "extract_video_range"),
    ).toHaveLength(1);
  });

  test("a LoRA known to Invoke is filled in", () => {
    const [lora] = nodesOfType(
      build(filmWithKnownLora()),
      "minimax_h3_lora_loader",
    );
    expect(lora?.data.inputs.lora?.value).toEqual(LORA_MODEL);
  });

  test("a LoRA known to Invoke stays a form field", () => {
    expect(loraFormFields(build(filmWithKnownLora()))).toHaveLength(1);
  });

  test("a LoRA unknown to Invoke becomes a form field", () => {
    const film = {
      ...filmWithScenes([5]),
      useTurboLora: false,
      loras: [createLora("style")],
    };
    expect(loraFormFields(build(film))).toHaveLength(1);
  });

  test("an uploaded start image is filled in", () => {
    const film = updateScene(filmWithScenes([5]), 0, { startImageId: "img" });
    const [image] = nodesOfType(
      build(film, { invokeImageName: () => "invoke.png", models: {} }),
      "image",
    );
    expect(image?.data.inputs.image?.value).toEqual({
      image_name: "invoke.png",
    });
  });

  test("an uploaded start image stays a form field", () => {
    const film = updateScene(filmWithScenes([5]), 0, { startImageId: "img" });
    const workflow = build(film, {
      invokeImageName: () => "invoke.png",
      models: {},
    });
    expect(
      workflow.exposedFields.filter((field) => field.fieldName === "image"),
    ).toHaveLength(1);
  });

  test("Segment clips reach the concat in Timeline order", () => {
    const workflow = build(filmWithScenes([10, 10, 10]));
    const [concat] = nodesOfType(workflow, "video_concat");
    const order: string[] = [];
    let collect = sourcesInto(workflow, concat?.id ?? "", "videos")[0];
    while (collect) {
      order.unshift(sourcesInto(workflow, collect, "item")[0] ?? "");
      collect = sourcesInto(workflow, collect, "collection")[0];
    }
    const videos = nodesOfType(workflow, "minimax_h3_latents_to_video").map(
      (node) => node.data.label,
    );
    const labelOf = (id: string) => {
      const node = workflow.nodes.find((candidate) => candidate.id === id);
      const upstream =
        node?.data.type === "extract_video_range"
          ? sourcesInto(workflow, id, "video")[0]
          : id;
      return workflow.nodes.find((candidate) => candidate.id === upstream)?.data
        .label;
    };
    expect(order.map(labelOf)).toEqual(videos);
  });

  test("reference mode never mixes frame and reference conditioning", () => {
    expect(
      nodesOfType(build(referenceFilm()), "minimax_h3_frame_conditioning"),
    ).toHaveLength(0);
  });

  test("reference mode conditions every Segment on references", () => {
    const film = referenceFilm();
    const segments = resolveSegments(film).length;
    expect(
      nodesOfType(build(film), "minimax_h3_reference_conditioning"),
    ).toHaveLength(segments);
  });

  test("a chosen main model is filled into the model loader", () => {
    const main = { ...LORA_MODEL, key: "h3", name: "MiniMax H3", type: "main" };
    const [loader] = nodesOfType(
      build(filmWithScenes([5]), { ...NO_INVOKE, models: { main } }),
      "minimax_h3_model_loader",
    );
    expect(loader?.data.inputs.model?.value).toEqual(main);
  });

  test("every image node has a place of its own on the canvas", () => {
    const character = { ...createCharacter("Ana"), referenceImageId: "face" };
    const film = {
      ...filmWithScenes([5, 5]),
      continuityMode: "reference" as const,
      characters: [character],
    };
    film.scenes = film.scenes.map((scene, index) => ({
      ...scene,
      startImageId: `scene-${index}`,
      characterIds: [character.id],
    }));
    const workflow = build(film);
    const place = (node: { position: { x: number; y: number } }) =>
      `${node.position.x},${node.position.y}`;
    const imagePlaces = nodesOfType(workflow, "image").map(place);
    const otherPlaces = workflow.nodes
      .filter((node) => node.data.type !== "image")
      .map(place);
    expect(imagePlaces).toHaveLength(3);
    expect(new Set(imagePlaces).size).toBe(3);
    expect(imagePlaces.some((at) => otherPlaces.includes(at))).toBe(false);
  });

  test("a chosen text encoder is filled into the model loader", () => {
    const textEncoder = {
      ...LORA_MODEL,
      key: "qwen3vl-int8",
      type: "qwen3_vl_encoder",
    };
    const [loader] = nodesOfType(
      build(filmWithScenes([5]), { ...NO_INVOKE, models: { textEncoder } }),
      "minimax_h3_model_loader",
    );
    expect(loader?.data.inputs.text_encoder_model?.value).toEqual(textEncoder);
  });

  test("without a chosen text encoder the loader field stays empty", () => {
    const [loader] = nodesOfType(
      build(filmWithScenes([5])),
      "minimax_h3_model_loader",
    );
    expect(loader?.data.inputs.text_encoder_model?.value).toBeNull();
  });

  test("a chosen Turbo LoRA is filled in", () => {
    const turboLora = { ...LORA_MODEL, key: "turbo" };
    const film = { ...filmWithScenes([5]), useTurboLora: true };
    const [lora] = nodesOfType(
      build(film, { ...NO_INVOKE, models: { turboLora } }),
      "minimax_h3_lora_loader",
    );
    expect(lora?.data.inputs.lora?.value).toEqual(turboLora);
  });

  test("a chosen Turbo LoRA stays a form field", () => {
    const film = { ...filmWithScenes([5]), useTurboLora: true };
    const workflow = build(film, {
      ...NO_INVOKE,
      models: { turboLora: { ...LORA_MODEL, key: "turbo" } },
    });
    expect(loraFormFields(workflow)).toHaveLength(1);
  });

  test("the steps field is labelled Steps in the form", () => {
    const [steps] = nodesOfType(build(filmWithScenes([5])), "integer").filter(
      (node) => node.data.label === "Steps",
    );
    expect(steps?.data.inputs.value?.label).toBe("Steps");
  });

  test("the seed field starts at the Film seed", () => {
    const film = { ...filmWithScenes([5]), seed: 1234 };
    const [seed] = seedNodes(build(film));
    expect(seed?.data.inputs.value?.value).toBe(1234);
  });

  test("the seed field has Invoke's shuffle button in the form", () => {
    const workflow = build(filmWithScenes([5]));
    const [seed] = seedNodes(workflow);
    const element = Object.values(workflow.form.elements).find(
      (candidate) =>
        candidate.type === "node-field" &&
        candidate.data.fieldIdentifier.nodeId === seed?.id,
    );
    expect(element?.type === "node-field" && element.data.showShuffle).toBe(
      true,
    );
  });

  test("other form fields have no shuffle button", () => {
    const fields = Object.values(build(filmWithScenes([5])).form.elements)
      .filter((element) => element.type === "node-field")
      .filter((element) => element.data.showShuffle);
    expect(fields).toHaveLength(1);
  });

  test("the first Segment renders with the form seed itself", () => {
    const workflow = build(filmWithScenes([5, 5, 5]));
    const [seed] = seedNodes(workflow);
    const [first] = nodesOfType(workflow, "minimax_h3_denoise");
    expect(sourcesInto(workflow, first?.id ?? "", "seed")).toEqual([
      seed?.id ?? "",
    ]);
  });

  test("Segment n renders with the form seed plus n", () => {
    const workflow = build(filmWithScenes([5, 5, 5]));
    const offsets = segmentSeedSums(workflow).map(
      (sum) => sum?.data.inputs.b?.value,
    );
    expect(offsets).toEqual([1, 2]);
  });

  test("every Segment seed sum starts from the form seed", () => {
    const workflow = build(filmWithScenes([5, 5, 5]));
    const [seed] = seedNodes(workflow);
    const addends = segmentSeedSums(workflow).flatMap((sum) =>
      sourcesInto(workflow, sum?.id ?? "", "a"),
    );
    expect(addends).toEqual([seed?.id ?? "", seed?.id ?? ""]);
  });

  test("a LoRA picked as both Turbo and Film LoRA is applied once", () => {
    const film = {
      ...filmWithScenes([5]),
      useTurboLora: true,
      loras: [{ ...createLora("style"), invokeModel: LORA_MODEL }],
    };
    const workflow = build(film, {
      ...NO_INVOKE,
      models: { turboLora: LORA_MODEL },
    });
    expect(nodesOfType(workflow, "minimax_h3_lora_loader")).toHaveLength(1);
  });

  test("a voice-only Character brings no LoRA", () => {
    const base = withCharacter(
      { ...filmWithScenes([5]), useTurboLora: false },
      "Narrator",
    );
    const narrator = base.characters[0];
    const film = updateScene(
      {
        ...base,
        characters: base.characters.map((character) => ({
          ...character,
          offScreen: true,
          loras: [{ ...createLora("voice"), invokeModel: LORA_MODEL }],
        })),
      },
      0,
      { characterIds: [narrator?.id ?? ""] },
    );
    expect(nodesOfType(build(film), "minimax_h3_lora_loader")).toHaveLength(0);
  });

  test("a Character LoRA that the Film already has is applied once", () => {
    const base = withCharacter(
      {
        ...filmWithScenes([5]),
        useTurboLora: false,
        loras: [{ ...createLora("style"), invokeModel: LORA_MODEL }],
      },
      "Jonas",
    );
    const jonas = base.characters[0];
    const film = updateScene(
      {
        ...base,
        characters: base.characters.map((character) => ({
          ...character,
          loras: [{ ...createLora("style"), invokeModel: LORA_MODEL }],
        })),
      },
      0,
      { characterIds: [jonas?.id ?? ""] },
    );
    expect(nodesOfType(build(film), "minimax_h3_lora_loader")).toHaveLength(1);
  });
});

function targetResolution(workflow: WorkflowJson): unknown {
  const [dimensions] = nodesOfType(workflow, "minimax_h3_ideal_dimensions");
  return dimensions?.data.inputs.target_resolution?.value;
}

describe("target resolution follows the Film quality", () => {
  test.each([
    ["low", "768 lowres"],
    ["medium", "480p"],
    ["high", "544p"],
    ["ultra", "768 highres"],
  ] as const)("%s quality renders at %s", (quality, resolution) => {
    const workflow = build({ ...filmWithScenes([5]), quality });
    expect(targetResolution(workflow)).toBe(resolution);
  });
});

describe("image reference detail follows the Film quality", () => {
  const ONE_SEGMENT_SECONDS = 5;

  test.each(["low", "medium"] as const)(
    "%s quality scales image references to the generation size",
    (quality) => {
      const details = imageReferenceDetails(
        build({ ...referenceFilm(ONE_SEGMENT_SECONDS), quality }),
      );
      expect(details).toEqual(["match"]);
    },
  );

  test.each(["high", "ultra"] as const)(
    "%s quality gives image references their full detail",
    (quality) => {
      const details = imageReferenceDetails(
        build({ ...referenceFilm(ONE_SEGMENT_SECONDS), quality }),
      );
      expect(details).toEqual(["max"]);
    },
  );

  test("a Scene start image gets the same detail as Character images", () => {
    const film = updateScene(
      { ...referenceFilm(ONE_SEGMENT_SECONDS), quality: "high" },
      0,
      { startImageId: "room" },
    );
    expect(imageReferenceDetails(build(film))).toEqual(["max", "max"]);
  });
});

describe("Scene transitions in the workflow", () => {
  function concatTransitions(film: Film) {
    return nodesOfType(build(film), "video_concat").map((node) => [
      node.data.inputs.transition?.value,
      node.data.inputs.transition_frames?.value,
    ]);
  }

  test("seamless Scenes share one crossfade node", () => {
    expect(concatTransitions(filmWithScenes([10, 10, 10]))).toEqual([
      ["crossfade", 4],
    ]);
  });

  test("a cut between Scenes gets a node of its own", () => {
    const film = updateScene(filmWithScenes([10, 10, 10]), 1, {
      transition: { kind: "cut" },
    });
    expect(concatTransitions(film)).toEqual([
      ["cut", 0],
      ["crossfade", 4],
    ]);
  });

  test("a fade through black uses its length in frames", () => {
    const film = updateScene(filmWithScenes([10, 10]), 1, {
      transition: { kind: "fadeThroughBlack", durationSec: 1 },
    });
    expect(concatTransitions(film)).toEqual([["fade_through_black", 24]]);
  });

  test("only the last concat node is the Film in the gallery", () => {
    const film = updateScene(filmWithScenes([10, 10, 10]), 1, {
      transition: { kind: "cut" },
    });
    expect(
      nodesOfType(build(film), "video_concat").map((node) => [
        node.data.label,
        node.data.isIntermediate,
      ]),
    ).toEqual([
      ["Film part 1", true],
      ["Film", false],
    ]);
  });

  test("a later concat node continues from the earlier one", () => {
    const film = updateScene(filmWithScenes([10, 10, 10]), 1, {
      transition: { kind: "cut" },
    });
    const workflow = build(film);
    const [first, last] = nodesOfType(workflow, "video_concat");
    let collect = sourcesInto(workflow, last?.id ?? "", "videos")[0];
    let firstItem = "";
    while (collect) {
      firstItem = sourcesInto(workflow, collect, "item")[0] ?? "";
      collect = sourcesInto(workflow, collect, "collection")[0];
    }
    expect(firstItem).toBe(first?.id ?? "missing");
  });
});
