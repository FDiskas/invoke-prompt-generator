import { z } from "zod";
import type { InvokeModelIdentifier } from "@/domain/schema";

const modelListSchema = z.object({
  models: z.array(
    z.object({
      key: z.string(),
      hash: z.string(),
      name: z.string(),
      base: z.string(),
      type: z.string(),
    }),
  ),
});

const uploadedImageSchema = z.object({ image_name: z.string() });

function isMiniMaxH3Base(base: string): boolean {
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .includes("minimaxh3");
}

export interface InvokeConnectionSettings {
  url: string;
  token: string;
}

/** The optional Invoke Connection: lists LoRAs and uploads Reference Images, never runs workflows. */
export class InvokeClient {
  private readonly baseUrl: string;

  constructor(private readonly settings: InvokeConnectionSettings) {
    this.baseUrl = settings.url.replace(/\/+$/, "");
  }

  async listMiniMaxLoras(): Promise<InvokeModelIdentifier[]> {
    const json = await this.request("/api/v2/models/?model_type=lora", {
      method: "GET",
    });
    return modelListSchema
      .parse(json)
      .models.filter((model) => isMiniMaxH3Base(model.base))
      .map(({ key, hash, name, base, type }) => ({
        key,
        hash,
        name,
        base,
        type,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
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
      throw new Error(`Invoke ${response.status} ${response.statusText}`);
    }
    return response.json();
  }
}
