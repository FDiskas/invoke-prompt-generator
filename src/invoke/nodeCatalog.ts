/**
 * Invoke CE v7.0.0 node definitions this app emits. Versions, input names and output names are
 * copied from `invokeai/app/invocations/` and the bundled MiniMax H3 default workflows at tag v7.0.0.
 */
export interface NodeSpec {
  version: string;
  /** Inputs written into `data.inputs`, with their default values. */
  inputs: Record<string, unknown>;
  /** Inputs that only take a connection and have no stored value. */
  connectionInputs: readonly string[];
  outputs: readonly string[];
}

const BOARD_INPUT = { board: "auto" };

export const NODE_CATALOG = {
  string: {
    version: "1.0.1",
    inputs: { value: "" },
    connectionInputs: [],
    outputs: ["value"],
  },
  integer: {
    version: "1.0.1",
    inputs: { value: 0 },
    connectionInputs: [],
    outputs: ["value"],
  },
  add: {
    version: "1.0.1",
    inputs: { a: 0, b: 0 },
    connectionInputs: [],
    outputs: ["value"],
  },
  image: {
    version: "1.0.2",
    inputs: { image: null },
    connectionInputs: [],
    outputs: ["image", "width", "height"],
  },
  collect: {
    version: "1.1.0",
    inputs: { collection: [] },
    connectionInputs: ["item"],
    outputs: ["collection"],
  },
  minimax_h3_model_loader: {
    version: "1.4.0",
    inputs: { model: null, transformer_model: null, text_encoder_model: null },
    connectionInputs: [],
    outputs: [
      "transformer",
      "text_encoder",
      "vae",
      "audio_vae",
      "model",
      "transformer_model",
      "text_encoder_model",
    ],
  },
  minimax_h3_lora_loader: {
    version: "1.1.0",
    inputs: { lora: null, weight: 1 },
    connectionInputs: ["transformer"],
    outputs: ["transformer", "lora_metadata"],
  },
  minimax_h3_ideal_dimensions: {
    version: "1.2.0",
    inputs: { width: 1344, height: 768, target_resolution: "768 lowres" },
    connectionInputs: [],
    outputs: ["width", "height"],
  },
  minimax_h3_text_encoder: {
    version: "1.1.0",
    inputs: { prompt: "", width: 1344, height: 768 },
    connectionInputs: [
      "text_encoder",
      "first_image",
      "last_image",
      "references",
      "num_frames",
    ],
    outputs: ["conditioning"],
  },
  minimax_h3_frame_conditioning: {
    version: "1.0.1",
    inputs: { width: 1344, height: 768 },
    connectionInputs: ["first_image", "last_image", "vae"],
    outputs: ["frame_conditioning"],
  },
  minimax_h3_image_reference: {
    version: "1.0.0",
    inputs: { image: null, detail: "max" },
    connectionInputs: [],
    outputs: ["reference"],
  },
  minimax_h3_video_reference: {
    version: "1.0.0",
    inputs: {
      video: null,
      conditioning: "video_audio",
      start_frame: 0,
      end_frame: -1,
    },
    connectionInputs: [],
    outputs: ["reference"],
  },
  minimax_h3_reference_conditioning: {
    version: "1.0.0",
    inputs: {
      references: null,
      vae: null,
      audio_vae: null,
      num_frames: 124,
      width: 1344,
      height: 768,
    },
    connectionInputs: [],
    outputs: ["reference_conditioning"],
  },
  minimax_h3_denoise: {
    version: "1.5.0",
    inputs: { width: 1344, height: 768, num_frames: "124", steps: 6, seed: 0 },
    connectionInputs: [
      "transformer",
      "positive_conditioning",
      "frame_conditioning",
      "reference_conditioning",
    ],
    outputs: [
      "video_latents",
      "audio_latents",
      "width",
      "height",
      "num_frames",
    ],
  },
  minimax_h3_latents_to_video: {
    version: "1.0.0",
    inputs: {},
    connectionInputs: [
      "video_latents",
      "audio_latents",
      "vae",
      "audio_vae",
      "metadata",
    ],
    outputs: ["video", "width", "height", "fps"],
  },
  extract_video_range: {
    version: "1.3.0",
    inputs: {
      video: null,
      start_frame: 0,
      end_frame: -1,
      fps: 24,
      ...BOARD_INPUT,
    },
    connectionInputs: [],
    outputs: [
      "video",
      "source_video",
      "width",
      "height",
      "num_frames",
      "fps",
      "duration",
      "start_frame",
      "end_frame",
    ],
  },
  video_frame_extract: {
    version: "1.1.0",
    inputs: { frame_index: -1, ...BOARD_INPUT },
    connectionInputs: ["video"],
    outputs: ["image", "width", "height"],
  },
  video_concat: {
    version: "1.3.0",
    inputs: {
      transition: "crossfade",
      transition_frames: 4,
      size_mismatch: "match_first",
      smart_render: true,
      ...BOARD_INPUT,
    },
    connectionInputs: ["videos", "fps"],
    outputs: ["video", "width", "height"],
  },
} as const satisfies Record<string, NodeSpec>;

export type NodeType = keyof typeof NODE_CATALOG;

export function nodeAcceptsInput(type: NodeType, field: string): boolean {
  const spec: NodeSpec = NODE_CATALOG[type];
  return field in spec.inputs || spec.connectionInputs.includes(field);
}

export function nodeHasOutput(type: NodeType, field: string): boolean {
  const spec: NodeSpec = NODE_CATALOG[type];
  return spec.outputs.includes(field);
}
