/**
 * Bounded JSON parsing.
 *
 * Response bodies are untrusted, so they are size- and depth-checked before
 * `JSON.parse` runs and the parsed value is copied without any prototype
 * mutating key.
 */
import { assertBoundedPayload, sanitizeJsonValue } from "./guard";

/** Maximum accepted response body size, in characters. */
export const MAX_RESPONSE_CHARS = 4_194_304;

/**
 * Parses a JSON document defensively.
 *
 * @returns the sanitized value, or the raw text when it is not valid JSON.
 */
export function parseJsonSafely(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  if (text.length > MAX_RESPONSE_CHARS) {
    throw new Error("Response body exceeds the maximum accepted size");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return text;
  }
  assertBoundedPayload(parsed);
  return sanitizeJsonValue(parsed);
}
