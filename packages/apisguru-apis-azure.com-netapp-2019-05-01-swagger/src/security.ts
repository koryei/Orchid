/**
 * Input hardening shared by the zero-dependency SDK and the semantic MCP
 * server. Every helper either returns a neutralised value or throws a
 * descriptive error that never echoes the rejected value.
 */

/** Keys that can pollute `Object.prototype` when merged into plain objects. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const QUERY_KEY = /^[A-Za-z0-9._~-]+$/;
const TRAVERSAL = /(^|[\\/])\.\.?([\\/]|$)/;

/** Longest accepted path/query identifier. */
export const MAX_SEGMENT_LENGTH = 256;
/** Longest accepted header value. */
export const MAX_HEADER_LENGTH = 8192;
/** Longest accepted query value. */
export const MAX_QUERY_LENGTH = 2048;
/** Deepest accepted JSON payload nesting. */
export const MAX_PAYLOAD_DEPTH = 16;
/** Largest accepted JSON payload node count. */
export const MAX_PAYLOAD_NODES = 5000;
/** Largest accepted serialized JSON payload. */
export const MAX_PAYLOAD_BYTES = 1_000_000;

/** True when `key` is a prototype-polluting property name. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** True when `value` contains ASCII control characters (CR, LF, NUL, ...). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/** Decode percent-encoding repeatedly so double-encoded payloads are visible. */
function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Validate one path parameter: no control characters, no path separators
 * (raw, encoded or double-encoded) and no `.`/`..` traversal segments.
 */
export function assertSafeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Control characters are not allowed in path parameter: ${name}`);
  }
  const decoded = fullyDecode(value);
  if (hasControlChars(decoded)) {
    throw new Error(`Control characters are not allowed in path parameter: ${name}`);
  }
  if (decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Path separators are not allowed in path parameter: ${name}`);
  }
  if (TRAVERSAL.test(decoded) || decoded.startsWith(".")) {
    throw new Error(`Path traversal is not allowed in path parameter: ${name}`);
  }
  return value;
}

/** Validate an HTTP header name against the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate an HTTP header value: no CRLF/control characters, bounded length. */
export function assertSafeHeaderValue(value: string): string {
  if (hasControlChars(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Validate a query-string parameter name. */
export function assertSafeQueryKey(key: string): string {
  if (!QUERY_KEY.test(key) || isDangerousKey(key)) {
    throw new Error("Invalid query parameter name");
  }
  return key;
}

/** Validate a query-string parameter value. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (hasControlChars(value)) {
    throw new Error(`Control characters are not allowed in query parameter: ${key}`);
  }
  if (value.length > MAX_QUERY_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  return value;
}

/**
 * Walk a JSON-ish payload and report the first unsafe trait: a
 * prototype-polluting key, excessive nesting, or excessive node count.
 * Returns `null` when the payload is safe.
 */
export function inspectPayload(
  value: unknown,
  maxDepth: number = MAX_PAYLOAD_DEPTH,
  maxNodes: number = MAX_PAYLOAD_NODES
): string | null {
  let nodes = 0;

  const walk = (node: unknown, depth: number): string | null => {
    nodes += 1;
    if (nodes > maxNodes) {
      return "Payload contains too many values";
    }
    if (depth > maxDepth) {
      return "Payload is nested too deeply";
    }
    if (Array.isArray(node)) {
      if (node.length > maxNodes) {
        return "Payload array is too long";
      }
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (isDangerousKey(key)) {
          return `Prototype-polluting key is not allowed: ${key}`;
        }
        if (key.length > MAX_SEGMENT_LENGTH) {
          return "Payload key is too long";
        }
        const problem = walk(record[key], depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
    }
    return null;
  };

  return walk(value, 0);
}

/** Throw when a request body is unsafe to serialize. */
export function assertSafePayload(value: unknown): void {
  const problem = inspectPayload(value);
  if (problem !== null) {
    throw new Error(problem);
  }
}

/** Remove a secret (bearer token) from any text that may surface in errors. */
export function redactSecret(secret: string | undefined, text: string): string {
  if (secret === undefined || secret.length === 0) {
    return text;
  }
  return text.split(secret).join("[redacted]");
}
