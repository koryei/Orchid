/**
 * Payload, header and JSON-shape guards shared by the SDK client and the MCP
 * server. They bound attacker-controlled input before it reaches fetch,
 * JSON.stringify or a Zod schema.
 */

/** Maximum supported JSON nesting depth. */
export const MAX_JSON_DEPTH = 32;
/** Maximum number of JSON nodes accepted in one payload. */
export const MAX_JSON_NODES = 50_000;
/** Maximum serialised size of one request or MCP tool input, in characters. */
export const MAX_PAYLOAD_CHARS = 1_000_000;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/**
 * Returns true when `value` is plain JSON within the depth, node and key
 * limits, contains no prototype-polluting keys and has no cycles.
 */
export function isSafeJson(value: unknown): boolean {
  if (value === null || typeof value !== "object") {
    return true;
  }
  const seen = new Set<object>();
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES || item.depth > MAX_JSON_DEPTH) {
      return false;
    }
    const current = item.node;
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    if (Array.isArray(current)) {
      for (const child of current) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    } else {
      for (const [key, child] of Object.entries(current as Record<string, unknown>)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return false;
        }
        stack.push({ node: child, depth: item.depth + 1 });
      }
    }
  }
  return true;
}

/**
 * @throws Error when `value` is too deep, too large or contains a
 * prototype-polluting key.
 */
export function assertSafeJson(value: unknown): void {
  if (!isSafeJson(value)) {
    throw new Error(
      "Rejected payload: unsafe JSON key, excessive nesting depth or excessive size"
    );
  }
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_VALUE_FORBIDDEN = /[\r\n\u0000]/;

/**
 * Rejects header names outside the HTTP token grammar and values carrying
 * CR, LF or NUL (header/response splitting).
 *
 * @throws Error when the header is unsafe.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Rejected header with an invalid name");
  }
  if (HEADER_VALUE_FORBIDDEN.test(value)) {
    throw new Error(`Rejected header ${name} containing control characters`);
  }
}

/**
 * Validates every entry of a header bag.
 *
 * @throws Error when any header is unsafe.
 */
export function assertSafeHeaders(headers: Record<string, string> | Headers | undefined): void {
  if (headers === undefined) {
    return;
  }
  const entries: Array<[string, string]> =
    headers instanceof Headers ? Array.from(headers.entries()) : Object.entries(headers);
  for (const [name, value] of entries) {
    assertSafeHeader(name, String(value));
  }
}

/**
 * @throws Error when the serialised payload exceeds `limit` characters.
 */
export function assertPayloadSize(text: string, limit: number = MAX_PAYLOAD_CHARS): void {
  if (text.length > limit) {
    throw new Error(`Rejected payload larger than ${limit} characters`);
  }
}
