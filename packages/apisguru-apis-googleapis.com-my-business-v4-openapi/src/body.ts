/**
 * Decode a response body into a JSON value.
 *
 * An empty body (for example `204 No Content`) decodes to `null` so every
 * successful result stays valid JSON when it is forwarded through an MCP tool
 * result. Unparseable text is returned to the caller, which decides whether it
 * is a hard error (2xx) or just an opaque error body (non-2xx).
 */
export type DecodedBody =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly text: string };

/** Decode raw response text. */
export function decodeBody(text: string): DecodedBody {
  if (text.length === 0) {
    return { ok: true, value: null };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, text };
  }
}
