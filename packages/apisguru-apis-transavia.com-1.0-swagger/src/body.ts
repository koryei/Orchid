/**
 * Lenient response-body decoding for the Transavia Airports SDK.
 *
 * The API answers with `application/json`, `text/json` or `text/plain`, so the
 * body is decoded leniently: JSON when it parses, the raw text otherwise, and
 * `undefined` for an empty body.
 */

/** Parse a response body as JSON, falling back to the raw text. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
