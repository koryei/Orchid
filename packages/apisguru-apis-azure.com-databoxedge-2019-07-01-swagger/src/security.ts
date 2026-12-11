/**
 * Hostile-input hardening shared by the SDK client, the MCP schemas and the
 * tool handlers: bounded payloads, traversal-free path values, header
 * sanitisation, prototype-pollution rejection and secret redaction.
 */

/** Maximum accepted length of a single caller-supplied string. */
export const MAX_TEXT = 8192;

/** Maximum accepted serialized JSON payload length. */
export const MAX_PAYLOAD = 262_144;

/** Maximum accepted JSON nesting depth. */
export const MAX_DEPTH = 24;

/** Maximum accepted number of JSON values in one payload. */
export const MAX_NODES = 20_000;

const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const TRAVERSAL = /^(?:\.|\.{2}|%2e|%2e%2e|%2e%2f|%2f|%5c)$/i;

const BEARER = /\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi;

const ASSIGNED_SECRET =
  /((?:token|secret|password|passwd|api[_-]?key|signature|authorization|credential)[A-Za-z0-9_-]{0,24}\s*[=:]\s*"?)[^\s"',;&]+/gi;

/** True for keys that can pollute an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/** Strip bearer/basic credentials and `token=...` pairs from a message. */
export function redact(message: string): string {
  return message.replace(BEARER, "$1 [redacted]").replace(ASSIGNED_SECRET, "$1[redacted]");
}

/** Decode a percent-encoded value once, tolerating malformed escapes. */
function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** True when a path value is a single safe segment (no traversal or injection). */
export function isSafePathValue(value: string): boolean {
  if (value.length === 0 || value.length > MAX_TEXT) {
    return false;
  }
  if (CONTROL_CHARS.test(value) || /[?#\\]/.test(value)) {
    return false;
  }
  const decoded = decodeOnce(decodeOnce(value));
  if (CONTROL_CHARS.test(decoded) || /[?#]/.test(decoded) || decoded.includes("\\")) {
    return false;
  }
  return !decoded.split("/").some((segment) => TRAVERSAL.test(segment));
}

/** Throw unless `value` is a single safe path segment. */
export function assertSafePathValue(name: string, value: string): string {
  if (!isSafePathValue(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return value;
}

/** Throw when a header value carries CRLF or another control character. */
export function cleanHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Throw when a query value carries CRLF or another control character. */
export function cleanQueryValue(value: string): string {
  if (CONTROL_CHARS.test(value) || value.length > MAX_TEXT) {
    throw new Error("Invalid query parameter value");
  }
  return value;
}

/**
 * Walk a JSON-like value iteratively (no recursion, so deep nesting cannot
 * exhaust the stack) and reject pollution keys, oversized strings and
 * over-deep or oversized payloads.
 */
export function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload exceeds the maximum accepted size");
    }
    if (item.depth > MAX_DEPTH) {
      throw new Error("Payload nesting is too deep");
    }
    const node = item.node;
    if (typeof node === "string") {
      if (node.length > MAX_TEXT) {
        throw new Error("Input exceeds the maximum accepted length");
      }
    } else if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node)) {
        if (isUnsafeKey(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        stack.push({ node: (node as Record<string, unknown>)[key], depth: item.depth + 1 });
      }
    }
  }
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    throw new Error("Payload is not serialisable");
  }
  if (serialized !== undefined && serialized.length > MAX_PAYLOAD) {
    throw new Error("Payload exceeds the maximum accepted size");
  }
}

/** Deep copy of a JSON-like value with every pollution key dropped. */
export function sanitize(value: unknown, depth = 1): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting is too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitize(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (isUnsafeKey(key)) {
        continue;
      }
      out[key] = sanitize(child, depth + 1);
    }
    return out;
  }
  return value;
}
