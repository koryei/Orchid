/**
 * Hardening helpers shared by the SDK client, the MCP server and the tests.
 *
 * Every helper either returns a value that is safe to interpolate into a URL,
 * a header or a JSON body, or throws a descriptive error. None of the helpers
 * ever echoes a bearer token back to the caller.
 */

/** Object keys that would let an attacker reach an object prototype. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum number of characters accepted for a single query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Maximum serialized input size accepted by the SDK and the MCP server. */
export const MAX_PAYLOAD_LENGTH = 65_536;

/** Maximum nesting depth accepted by the SDK and the MCP server. */
export const MAX_PAYLOAD_DEPTH = 8;

/** Maximum number of nodes accepted by the SDK and the MCP server. */
export const MAX_PAYLOAD_NODES = 10_000;

const REDACTED = "[REDACTED]";
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

/** Reject header values carrying CRLF or any other control character. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject query values carrying control characters or an unbounded length. */
export function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHARACTERS.test(value)) {
    throw new Error("Invalid control character in query value");
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query value too long");
  }
  return value;
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Percent-encode a path parameter after proving that neither the raw value
 * nor any of its decoded forms can escape the current path segment
 * (`..`, `/`, `\` and control characters are all refused).
 */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  let decoded = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    if (
      decoded.includes("..") ||
      decoded.includes("/") ||
      decoded.includes("\\") ||
      CONTROL_CHARACTERS.test(decoded)
    ) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    const next = decodeOnce(decoded);
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  return encodeURIComponent(raw);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function entriesOf(node: object): [string, unknown][] {
  if (Array.isArray(node)) {
    return node.map((item, index) => [String(index), item]);
  }
  return Object.entries(node as Record<string, unknown>);
}

/**
 * Walk a JSON-like payload and refuse prototype-polluting keys, cycles,
 * excessive nesting, excessive node counts and oversized content before it
 * reaches the network or a schema parser.
 */
export function assertSafePayload(value: unknown, limit: number = MAX_PAYLOAD_LENGTH): void {
  const ancestors = new Set<unknown>();
  let size = 0;
  let nodes = 0;

  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload has too many nodes");
    }
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (typeof node === "string") {
      size += node.length;
      if (size > limit) {
        throw new Error("Payload too large");
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (ancestors.has(node)) {
      throw new Error("Cyclic payload rejected");
    }
    ancestors.add(node);
    for (const [key, child] of entriesOf(node)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      size += key.length;
      if (size > limit) {
        throw new Error("Payload too large");
      }
      walk(child, depth + 1);
    }
    ancestors.delete(node);
  };

  walk(value, 0);
}

/**
 * Tolerant variant used for untrusted response bodies: forbidden keys are
 * dropped instead of raising, and the result has a normal prototype.
 */
export function dropUnsafeKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => dropUnsafeKeys(item));
  }
  if (!isRecord(value)) {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = dropUnsafeKeys(child);
  }
  return out;
}

/** Remove a known secret and any bearer credential from an error message. */
export function redactSecrets(message: string, secret?: string): string {
  let out = message;
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join(REDACTED);
  }
  return out.replace(/Bearer\s+[^\s"']+/gi, `Bearer ${REDACTED}`);
}
