import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { ProviderApiError } from "@/assistant/providers";
import { translate as t } from "@/i18n/translate";
import { InvokeApiError } from "@/invoke/invokeClient";
import { describeError } from "./errorMessage";

describe("describeError", () => {
  test("asks for a new key when the AI provider rejects it", () => {
    expect(describeError(new ProviderApiError(401, "401: bad key"))).toBe(
      t.settingsKeyRejected,
    );
  });

  test("keeps the message of another AI provider error", () => {
    expect(describeError(new ProviderApiError(429, "429: Rate limit"))).toBe(
      "429: Rate limit",
    );
  });

  test("points to the token when Invoke answers 401", () => {
    expect(describeError(new InvokeApiError(401, "Unauthorized"))).toBe(
      t.errorInvokeToken,
    );
  });

  test("points to the URL when Invoke answers 404", () => {
    expect(describeError(new InvokeApiError(404, "Not Found"))).toBe(
      t.errorInvokeNotFound,
    );
  });

  test("gives the status of another Invoke error", () => {
    expect(describeError(new InvokeApiError(500, "Server Error"))).toBe(
      "Invoke answered with error 500.",
    );
  });

  test("explains a server that cannot be reached", () => {
    expect(describeError(new TypeError("Failed to fetch"))).toBe(
      t.errorNetwork,
    );
  });

  test("explains an answer that is not JSON", () => {
    expect(describeError(new SyntaxError("Unexpected token"))).toBe(
      t.errorNotJson,
    );
  });

  test("explains an answer with an unexpected format", () => {
    const parsed = z.object({ prompts: z.array(z.string()) }).safeParse({});
    expect(describeError(parsed.error)).toBe(t.errorUnexpectedAnswer);
  });

  test("shows the raw text of an unknown error", () => {
    expect(describeError(new Error("Something odd"))).toBe(
      "Error: Something odd",
    );
  });

  test("shows the raw text of a thrown string", () => {
    expect(describeError("plain text")).toBe("plain text");
  });
});
