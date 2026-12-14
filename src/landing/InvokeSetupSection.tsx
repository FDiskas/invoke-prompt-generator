import { ShieldAlertIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { translate as t } from "@/i18n/translate";
import { CodeBlock } from "./CodeBlock";
import { invokeCorsYaml, ORIGIN_PLACEHOLDER, SECTION_IDS } from "./content";
import { InvokeCheck } from "./InvokeCheck";
import { Section } from "./Section";

const neverChanges = () => () => {};

/** The prerendered HTML has the placeholder; the browser swaps in the real origin after hydration. */
function usePageOrigin(): string {
  return useSyncExternalStore(
    neverChanges,
    () => window.location.origin,
    () => ORIGIN_PLACEHOLDER,
  );
}

export function InvokeSetupSection() {
  const pageOrigin = usePageOrigin();

  return (
    <Section
      id={SECTION_IDS.invoke}
      title={t.landingInvokeTitle}
      lead={t.landingInvokeLead}
    >
      <p className="mb-6 text-muted-foreground">{t.landingInvokeNeeds}</p>
      <div className="grid gap-8 lg:grid-cols-[3fr_2fr]">
        <ol className="list-decimal space-y-5 pl-5 marker:font-semibold">
          <li className="space-y-3">
            <p>{t.landingInvokeStepYaml}</p>
            <CodeBlock
              code={invokeCorsYaml(pageOrigin)}
              label="invokeai.yaml"
            />
            <p className="text-muted-foreground text-sm">
              {t.landingInvokeOriginNote}
            </p>
          </li>
          <li>{t.landingInvokeStepRestart}</li>
          <li>{t.landingInvokeStepSettings}</li>
        </ol>
        <div className="space-y-4">
          <InvokeCheck pageOrigin={pageOrigin} />
          <p className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-sm">
            <ShieldAlertIcon
              className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
              aria-hidden
            />
            {t.landingInvokeLocalNetwork}
          </p>
        </div>
      </div>
    </Section>
  );
}
