import { z } from "zod";

const PROBE_TIMEOUT_MS = 5000;
const VERSION_PATH = "/api/v1/app/version";
const SIGN_IN_STATUSES: readonly number[] = [401, 403];

const versionSchema = z.object({ version: z.string() });

export type InvokeProbeResult =
  | { kind: "connected"; version: string }
  | { kind: "needsSignIn" }
  | { kind: "httpError"; status: number }
  | { kind: "unreachable" };

/** Asks the Invoke server at `invokeUrl` for its version, the cheapest call that proves CORS works. */
export async function probeInvoke(
  invokeUrl: string,
  fetchImpl: typeof fetch = fetch,
): Promise<InvokeProbeResult> {
  const endpoint = `${invokeUrl.trim().replace(/\/+$/, "")}${VERSION_PATH}`;
  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
  } catch {
    return { kind: "unreachable" };
  }
  if (SIGN_IN_STATUSES.includes(response.status)) {
    return { kind: "needsSignIn" };
  }
  if (!response.ok) {
    return { kind: "httpError", status: response.status };
  }
  const parsed = versionSchema.safeParse(
    await response.json().catch(() => null),
  );
  return parsed.success
    ? { kind: "connected", version: parsed.data.version }
    : { kind: "httpError", status: response.status };
}
