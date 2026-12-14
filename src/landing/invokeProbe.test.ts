import { describe, expect, test } from "bun:test";
import { probeInvoke } from "./invokeProbe";

function answering(status: number, body: unknown): typeof fetch {
  return (async () =>
    Response.json(body, { status })) as unknown as typeof fetch;
}

function recordingUrls(urls: string[]): typeof fetch {
  return (async (input: string | URL | Request) => {
    urls.push(String(input));
    return Response.json({ version: "7.0.0" });
  }) as unknown as typeof fetch;
}

const unreachable = (async () => {
  throw new TypeError("Failed to fetch");
}) as unknown as typeof fetch;

describe("probeInvoke", () => {
  test("reports the version when Invoke answers", async () => {
    const result = await probeInvoke(
      "http://localhost:9090",
      answering(200, { version: "7.0.0" }),
    );
    expect(result).toEqual({ kind: "connected", version: "7.0.0" });
  });

  test("calls the version endpoint without a double slash after a trailing slash", async () => {
    const urls: string[] = [];
    await probeInvoke(" http://localhost:9090/ ", recordingUrls(urls));
    expect(urls).toEqual(["http://localhost:9090/api/v1/app/version"]);
  });

  test("asks for sign-in on 401", async () => {
    const result = await probeInvoke(
      "http://localhost:9090",
      answering(401, {}),
    );
    expect(result).toEqual({ kind: "needsSignIn" });
  });

  test("asks for sign-in on 403", async () => {
    const result = await probeInvoke(
      "http://localhost:9090",
      answering(403, {}),
    );
    expect(result).toEqual({ kind: "needsSignIn" });
  });

  test("reports other HTTP errors with their status", async () => {
    const result = await probeInvoke(
      "http://localhost:9090",
      answering(500, {}),
    );
    expect(result).toEqual({ kind: "httpError", status: 500 });
  });

  test("treats an answer without a version as an HTTP error", async () => {
    const result = await probeInvoke(
      "http://localhost:9090",
      answering(200, { name: "not invoke" }),
    );
    expect(result).toEqual({ kind: "httpError", status: 200 });
  });

  test("reports unreachable when the request fails, as with a CORS block", async () => {
    const result = await probeInvoke("http://localhost:9090", unreachable);
    expect(result).toEqual({ kind: "unreachable" });
  });
});
