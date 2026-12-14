import type { Lora } from "@/domain/schema";

export interface ChainedLora {
  lora: Lora;
  label: string;
}

/**
 * Keeps each Invoke LoRA once: Invoke stops a run when the same LoRA is applied to the transformer
 * twice. LoRAs not yet picked in Invoke cannot be compared and are all kept.
 */
export function withoutRepeatedLoras(
  loras: readonly ChainedLora[],
  alreadyApplied: ReadonlySet<string> = new Set(),
): ChainedLora[] {
  const applied = new Set(alreadyApplied);
  return loras.filter(({ lora }) => {
    const key = lora.invokeModel?.key;
    if (!key) {
      return true;
    }
    if (applied.has(key)) {
      return false;
    }
    applied.add(key);
    return true;
  });
}

export function appliedLoraKeys(loras: readonly ChainedLora[]): Set<string> {
  return new Set(
    loras.flatMap(({ lora }) =>
      lora.invokeModel ? [lora.invokeModel.key] : [],
    ),
  );
}
