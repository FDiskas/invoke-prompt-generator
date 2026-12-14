import type { Film, Lora } from "@/domain/schema";
import {
  type ChosenModels,
  type InvokeModelCatalog,
  transformersFor,
} from "./invokeModels";

/** Whether the app could read the model list of the Invoke install in Settings. */
export type InvokeConnection = "off" | "ready" | "failed";

/**
 * Something in the Invoke install or in Settings that makes Invoke stop the exported run, or leaves
 * a form field empty. Most can be fixed in the Invoke form; see {@link blocksExport} for the rest.
 */
export type InvokeSetupIssue =
  | { code: "invokeUnreachable" }
  | { code: "invokeNoMainModel"; available: number }
  | { code: "invokeNoRef2vaTransformer"; available: number }
  | { code: "invokeNoTurboLora" }
  | { code: "invokeLoraMissing"; name: string };

export interface InvokeSetup {
  film: Film;
  connection: InvokeConnection;
  catalog: InvokeModelCatalog;
  chosen: ChosenModels;
}

function filmLoras(film: Film): Lora[] {
  return [
    ...film.loras,
    ...film.characters.flatMap((character) => character.loras),
  ];
}

function missingLoras(
  film: Film,
  catalog: InvokeModelCatalog,
): InvokeSetupIssue[] {
  const installed = new Set(catalog.loras.map((lora) => lora.key));
  const missing = filmLoras(film).filter(
    (lora) => lora.invokeModel && !installed.has(lora.invokeModel.key),
  );
  return [...new Set(missing.map((lora) => lora.name))].map((name) => ({
    code: "invokeLoraMissing",
    name,
  }));
}

/**
 * True when the run is sure to fail. Reference mode without a Ref2VA transformer is one: the main
 * model folder cannot load Ref2VA weights, so Invoke runs its FL2VA transformer and stops at the
 * first reference ("This transformer is the FL2VA task checkpoint, which cannot consume references").
 */
export function blocksExport(issue: InvokeSetupIssue): boolean {
  return issue.code === "invokeNoRef2vaTransformer";
}

/** Checks the models an exported workflow will use against what Invoke has installed. */
export function checkInvokeSetup({
  film,
  connection,
  catalog,
  chosen,
}: InvokeSetup): InvokeSetupIssue[] {
  if (connection === "off") {
    return [];
  }
  if (connection === "failed") {
    return [{ code: "invokeUnreachable" }];
  }
  const issues: InvokeSetupIssue[] = [];
  if (!chosen.main) {
    issues.push({
      code: "invokeNoMainModel",
      available: catalog.mainModels.length,
    });
  }
  if (film.continuityMode === "reference" && !chosen.transformer) {
    issues.push({
      code: "invokeNoRef2vaTransformer",
      available: transformersFor(catalog, "reference").length,
    });
  }
  if (film.useTurboLora && !chosen.turboLora) {
    issues.push({ code: "invokeNoTurboLora" });
  }
  return [...issues, ...missingLoras(film, catalog)];
}
