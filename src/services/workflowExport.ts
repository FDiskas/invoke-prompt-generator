import type { Film } from "@/domain/schema";
import { resolveSegments } from "@/domain/segmentPrompts";
import { InvokeClient } from "@/invoke/invokeClient";
import {
  type ChosenModels,
  chooseModels,
  type ModelChoice,
} from "@/invoke/invokeModels";
import { buildFilmWorkflow } from "@/invoke/workflowBuilder";
import type { WorkflowJson } from "@/invoke/workflowGraph";
import { referencedImageIds } from "@/storage/catalogTransfer";
import { type AppSettings, getImage, saveImage } from "@/storage/database";
import { downloadJson, safeFileName } from "./fileDownload";

/** Uploads the Film's Reference Images to Invoke once, and returns the names Invoke gave them. */
async function uploadImages(
  film: Film,
  client: InvokeClient,
): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  for (const imageId of new Set(referencedImageIds(film))) {
    const image = await getImage(imageId);
    if (!image) {
      continue;
    }
    if (!image.invokeImageName) {
      image.invokeImageName = await client.uploadImage(image.blob, image.name);
      await saveImage(image);
    }
    names.set(imageId, image.invokeImageName);
  }
  return names;
}

export function modelChoiceOf(settings: AppSettings): ModelChoice {
  return {
    mainModelKey: settings.invokeMainModelKey,
    fl2vaTransformerKey: settings.invokeFl2vaTransformerKey,
    ref2vaTransformerKey: settings.invokeRef2vaTransformerKey,
    textEncoderKey: settings.invokeTextEncoderKey,
    turboLoraKey: settings.invokeTurboLoraKey,
  };
}

export function invokeClientFor(
  settings: AppSettings,
): InvokeClient | undefined {
  return settings.invokeUrl
    ? new InvokeClient({ url: settings.invokeUrl, token: settings.invokeToken })
    : undefined;
}

export async function createFilmWorkflow(
  film: Film,
  settings: AppSettings,
): Promise<WorkflowJson> {
  const client = invokeClientFor(settings);
  const [imageNames, models] = client
    ? await Promise.all([
        uploadImages(film, client),
        client
          .listMiniMaxModels()
          .then((catalog) =>
            chooseModels(catalog, modelChoiceOf(settings), film.continuityMode),
          ),
      ])
    : [new Map<string, string>(), {} satisfies ChosenModels];
  return buildFilmWorkflow(film, resolveSegments(film), {
    invokeImageName: (imageId) => imageNames.get(imageId),
    models,
  });
}

export async function downloadFilmWorkflow(
  film: Film,
  settings: AppSettings,
): Promise<void> {
  downloadJson(
    `${safeFileName(film.title)}.workflow.json`,
    await createFilmWorkflow(film, settings),
  );
}
