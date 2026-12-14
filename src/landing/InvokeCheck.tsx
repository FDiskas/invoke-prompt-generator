import { LoaderIcon, PlugZapIcon } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { translate as t, withParams } from "@/i18n/translate";
import { DEFAULT_INVOKE_URL } from "./content";
import { type InvokeProbeResult, probeInvoke } from "./invokeProbe";

type CheckState = { kind: "idle" } | { kind: "checking" } | InvokeProbeResult;

function resultMessage(result: InvokeProbeResult, pageOrigin: string): string {
  switch (result.kind) {
    case "connected":
      return withParams(t.landingCheckOk, { version: result.version });
    case "needsSignIn":
      return t.landingCheckSignIn;
    case "httpError":
      return withParams(t.landingCheckHttpError, { status: result.status });
    case "unreachable":
      return withParams(t.landingCheckUnreachable, { origin: pageOrigin });
  }
}

/** Tests from the visitor's browser whether their Invoke answers this page; runs only on click. */
export function InvokeCheck({ pageOrigin }: { pageOrigin: string }) {
  const inputId = useId();
  const [invokeUrl, setInvokeUrl] = useState(DEFAULT_INVOKE_URL);
  const [state, setState] = useState<CheckState>({ kind: "idle" });

  const check = async (event: FormEvent) => {
    event.preventDefault();
    setState({ kind: "checking" });
    setState(await probeInvoke(invokeUrl));
  };

  const isChecking = state.kind === "checking";
  const message =
    state.kind === "idle" || state.kind === "checking"
      ? null
      : resultMessage(state, pageOrigin);

  return (
    <form
      onSubmit={(event) => void check(event)}
      className="space-y-3 rounded-xl border bg-card p-5"
    >
      <h3 className="font-semibold">{t.landingCheckTitle}</h3>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="flex-1 space-y-1.5">
          <label htmlFor={inputId} className="font-medium text-sm">
            {t.landingCheckUrlLabel}
          </label>
          <Input
            id={inputId}
            type="url"
            required
            value={invokeUrl}
            onChange={(event) => setInvokeUrl(event.target.value)}
          />
        </div>
        <Button type="submit" disabled={isChecking}>
          {isChecking ? (
            <LoaderIcon className="animate-spin" aria-hidden />
          ) : (
            <PlugZapIcon aria-hidden />
          )}
          {isChecking ? t.landingCheckChecking : t.landingCheckButton}
        </Button>
      </div>
      <p aria-live="polite" className="min-h-5 text-sm">
        {message && (
          <span
            className={
              state.kind === "connected"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-destructive"
            }
          >
            {message}
          </span>
        )}
      </p>
      <p className="text-muted-foreground text-xs">{t.landingCheckNote}</p>
    </form>
  );
}
