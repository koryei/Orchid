/**
 * Hardening helpers shared by the SDK client, the MCP server and the OAuth
 * token provider.
 *
 * Every helper refuses hostile input with a plain `Error` whose message never
 * contains a credential, a token or attacker controlled content.
 */

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Maximum nesting depth accepted for any request payload or tool input. */
export const MAX_INPUT_DEPTH = 64;

/** Maximum number of values accepted in one payload (wide-payload denial of service). */
export const MAX_INPUT_NODES = 100_000;

/** Maximum serialised request payload size in bytes. */
export const MAX_PAYLOAD_BYTES = 8_000_000;

/** Maximum length accepted for a single header value, query parameter or path parameter. */
export const MAX_TEXT_LENGTH = 8_192;

/**
 * Refuse a key that would pollute an object prototype when it is copied into a
 * request, a query string or a header map.
 */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error("Prototype pollution key rejected");
  }
}

/**
 * Whether a single path segment is a dot segment, including the
 * percent-encoded spellings the WHATWG URL parser also folds away
 * (`%2e`, `.%2e`, `%2e.`, `%2e%2e`).
 */
function isDotSegment(segment: string): boolean {
  const decoded = segment.replace(/%2e/gi, ".");
  return decoded === "." || decoded === "..";
}

/**
 * Refuse a request path that could escape the configured origin: control
 * characters, backslashes (normalised to `/` by the URL parser) and `.`/`..`
 * dot segments in any spelling.
 */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARACTERS.test(path)) {
    throw new Error("Control character rejected in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Backslash rejected in request path");
  }
  for (const segment of path.split("/")) {
    if (isDotSegment(segment)) {
      throw new Error("Path traversal blocked");
    }
  }
}

/** Validate a header name and value, refusing CRLF and control characters. */
export function sanitizeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_TEXT_LENGTH) {
    throw new Error("Header value too long");
  }
  return { name, value };
}

/**
 * Walk a JSON-like value refusing prototype polluting keys, excessive nesting
 * and pathological width (denial-of-service vectors for recursive parsers).
 */
export function assertSafeStructure(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: 0 }
): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_INPUT_NODES) {
    throw new Error("Payload has too many entries");
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeStructure(entry, depth + 1, budget);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    assertSafeKey(key);
    assertSafeStructure(record[key], depth + 1, budget);
  }
}

/** Refuse a serialised payload above {@link MAX_PAYLOAD_BYTES}. */
export function assertPayloadSize(payload: string): void {
  if (payload.length > MAX_PAYLOAD_BYTES) {
    throw new Error("Request payload too large");
  }
}

/**
 * Remove every credential from a message before it is surfaced to a caller or
 * written to a log.
 */
export function redact(message: string, secrets: readonly (string | undefined)[]): string {
  let output = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      output = output.split(secret).join("[redacted]");
    }
  }
  return output;
}
