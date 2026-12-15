import { ZodError } from "zod";
import { ProviderApiError } from "@/assistant/providers";
import { translate as t, withParams } from "@/i18n/translate";
import { InvokeApiError } from "@/invoke/invokeClient";

const HTTP_UNAUTHORIZED = 401;
const HTTP_FORBIDDEN = 403;
const HTTP_NOT_FOUND = 404;

/** fetch() rejects with a TypeError when the server cannot be reached or CORS blocks it. */
function isNetworkFailure(error: unknown): boolean {
  return error instanceof TypeError && /fetch|network/i.test(error.message);
}

function invokeErrorText(error: InvokeApiError): string {
  if (error.status === HTTP_UNAUTHORIZED || error.status === HTTP_FORBIDDEN) {
    return t.errorInvokeToken;
  }
  if (error.status === HTTP_NOT_FOUND) return t.errorInvokeNotFound;
  return withParams(t.errorInvokeStatus, { status: error.status });
}

/** A clear sentence for a known error; the raw error text for any other. */
export function describeError(error: unknown): string {
  if (error instanceof ProviderApiError) {
    return error.rejectsKey() ? t.settingsKeyRejected : error.message;
  }
  if (error instanceof InvokeApiError) return invokeErrorText(error);
  if (isNetworkFailure(error)) return t.errorNetwork;
  if (error instanceof SyntaxError) return t.errorNotJson;
  if (error instanceof ZodError) return t.errorUnexpectedAnswer;
  return String(error);
}
