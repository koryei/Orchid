/**
 * Request-body serialisation guard.
 *
 * JSON bodies supplied by callers are scrubbed of prototype-polluting keys
 * (`__proto__`, `constructor`, `prototype`) and depth-bounded before they are
 * stringified, so a hostile payload can never reach the wire verbatim.
 */
import { sanitizeJsonValue } from "./security";

/** Serialise a request body, dropping prototype-polluting keys. */
export function serializeBody(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  return JSON.stringify(sanitizeJsonValue(body));
}
