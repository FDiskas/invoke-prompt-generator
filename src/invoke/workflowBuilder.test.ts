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

  test("a LoRA known to Invoke is filled in, not exposed", () => {
    const film = {
      ...filmWithScenes([5]),
      useTurboLora: false,
      loras: [{ ...createLora("style"), invokeModel: LORA_MODEL }],
    };
    expect(
      build(film).exposedFields.some((field) => field.fieldName === "lora"),
    ).toBe(false);
  });

  test("a LoRA unknown to Invoke becomes a form field", () => {
    const film = {
      ...filmWithScenes([5]),
      useTurboLora: false,
      loras: [createLora("style")],
    };
    expect(
      build(film).exposedFields.filter((field) => field.fieldName === "lora"),
    ).toHaveLength(1);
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
    const base = withCharacter(filmWithScenes([20]), "Jonas");
    const character = { ...base.characters[0]!, referenceImageId: "face" };
    const film = updateScene(
      { ...base, characters: [character], continuityMode: "reference" },
      0,
      {
        characterIds: [character.id],
      },
    );
    expect(
      nodesOfType(build(film), "minimax_h3_frame_conditioning"),
    ).toHaveLength(0);
  });

  test("reference mode conditions every Segment on references", () => {
    const base = withCharacter(filmWithScenes([20]), "Jonas");
    const character = { ...base.characters[0]!, referenceImageId: "face" };
    const film = updateScene(
      { ...base, characters: [character], continuityMode: "reference" },
      0,
      {
        characterIds: [character.id],
      },
    );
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

  test("a chosen Turbo LoRA is filled in and not asked for in the form", () => {
    const film = { ...filmWithScenes([5]), useTurboLora: true };
    const workflow = build(film, {
      ...NO_INVOKE,
      models: { turboLora: { ...LORA_MODEL, key: "turbo" } },
    });
    expect(
      workflow.exposedFields.some((field) => field.fieldName === "lora"),
    ).toBe(false);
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
