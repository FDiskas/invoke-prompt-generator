import { z } from "zod";
import { catalogOf, type InvokeModelCatalog } from "./invokeModels";

const modelListSchema = z.object({
  models: z.array(
    z.object({
      key: z.string(),
      hash: z.string(),
      name: z.string(),
      base: z.string(),
      type: z.string(),
      format: z.string().optional(),
      variant: z.string().nullish(),
    }),
  ),
});

const uploadedImageSchema = z.object({ image_name: z.string() });

export interface InvokeConnectionSettings {
  url: string;
  token: string;
}

/** Invoke answered with an HTTP error status. */
export class InvokeApiError extends Error {
  constructor(
    readonly status: number,
    statusText: string,
  ) {
    super(`Invoke ${status} ${statusText}`);
    this.name = "InvokeApiError";
  }
}

/** The optional Invoke Connection: lists models and uploads Reference Images, never runs workflows. */
export class InvokeClient {
  private readonly baseUrl: string;

  constructor(private readonly settings: InvokeConnectionSettings) {
    this.baseUrl = settings.url.replace(/\/+$/, "");
  }

  /** The MiniMax H3 main models, single-file transformers, text encoders and LoRAs of this install. */
  async listMiniMaxModels(): Promise<InvokeModelCatalog> {
    const json = await this.request("/api/v2/models/", { method: "GET" });
    return catalogOf(modelListSchema.parse(json).models);
  }

  async uploadImage(blob: Blob, fileName: string): Promise<string> {
    const body = new FormData();
    body.append("file", blob, fileName);
    const json = await this.request(
      "/api/v1/images/upload?image_category=user&is_intermediate=false",
      {
        method: "POST",
        body,
      },
    );
    return uploadedImageSchema.parse(json).image_name;
  }

  private async request(path: string, init: RequestInit): Promise<unknown> {
    const headers: Record<string, string> = this.settings.token
      ? { Authorization: `Bearer ${this.settings.token}` }
      : {};
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers,
    });
    if (!response.ok) {
      throw new InvokeApiError(response.status, response.statusText);
    }
    return response.json();
  }
}
