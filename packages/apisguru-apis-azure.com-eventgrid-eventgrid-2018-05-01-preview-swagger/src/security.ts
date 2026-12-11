/**
 * Shared input-hardening guards for the SDK client and the MCP server.
 *
 * Every guard fails closed: it throws a short, value-free error instead of
 * forwarding attacker-controlled data to `fetch` or to a Zod schema.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:\.\.|%2e%2e|%2e\.|\.%2e)/i;

/** Depth allowed for request bodies and MCP tool inputs. */
export const MAX_PAYLOAD_DEPTH = 12;
/** Total object/array nodes allowed in one payload. */
export const MAX_PAYLOAD_NODES = 5000;
/** Maximum length of a single payload string. */
export const MAX_PAYLOAD_STRING = 8192;
/** Maximum number of entries in a payload array. */
export const MAX_PAYLOAD_ARRAY = 1000;

/** True for keys that could pollute an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

interface Budget {
  nodes: number;
}

function walk(
  value: unknown,
  depth: number,
  budget: Budget,
  seen: Set<unknown>,
  maxDepth: number,
  maxString: number
): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_PAYLOAD_NODES) {
    throw new Error("Payload rejected: too many nodes");
  }
  if (depth > maxDepth) {
    throw new Error("Payload rejected: nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > maxString) {
      throw new Error("Payload rejected: string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new Error("Payload rejected: cyclic reference");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > MAX_PAYLOAD_ARRAY) {
      throw new Error("Payload rejected: array too large");
    }
    for (const item of value) {
      walk(item, depth + 1, budget, seen, maxDepth, maxString);
    }
  } else {
    for (const [key, item] of Object.entries(value)) {
      if (isUnsafeKey(key)) {
        throw new Error(`Payload rejected: forbidden key ${key}`);
      }
      walk(item, depth + 1, budget, seen, maxDepth, maxString);
    }
  }
  seen.delete(value);
}

/**
 * Reject oversized, deeply nested, cyclic, or prototype-polluting payloads.
 * Runs in linear time so hostile JSON cannot exhaust the process.
 */
export function assertSafePayload(
  value: unknown,
  maxDepth: number = MAX_PAYLOAD_DEPTH,
  maxString: number = MAX_PAYLOAD_STRING
): void {
  walk(value, 0, { nodes: 0 }, new Set<unknown>(), maxDepth, maxString);
}

function decode(value: string, name: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    throw new Error(`Invalid percent-encoding in path parameter: ${name}`);
  }
}

function hasTraversal(text: string): boolean {
  return TRAVERSAL.test(text);
}

/** Validate one path parameter before it is URL-encoded into a template. */
export function assertSafePathValue(name: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (value.includes("\\")) {
    throw new Error(`Invalid path separator in path parameter: ${name}`);
  }
  if (/%2f|%5c/i.test(value)) {
    throw new Error(`Invalid encoded separator in path parameter: ${name}`);
  }
  const decoded = decode(value, name);
  if (hasTraversal(value) || hasTraversal(decoded)) {
    throw new Error(`Path traversal rejected in path parameter: ${name}`);
  }
  if (name !== "scope" && (value.includes("/") || decoded.includes("/"))) {
    throw new Error(`Invalid slash in path parameter: ${name}`);
  }
}

/** Validate a fully expanded request path. */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Invalid control character in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Invalid backslash in request path");
  }
  if (path.includes("//")) {
    throw new Error("Invalid duplicate slash in request path");
  }
  if (hasTraversal(path)) {
    throw new Error("Path traversal rejected in request path");
  }
}

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Validate a header name. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name) || isUnsafeKey(name.toLowerCase())) {
    throw new Error(`Invalid header name: ${redactSecrets(name).slice(0, 32)}`);
  }
}

/** Validate a header value (CRLF and control characters are refused). */
export function assertSafeHeaderValue(value: string): void {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
}

/** Mask bearer credentials and secret-looking query parameters. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(bearer|basic|digest)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(
      /\b(sig|token|access_token|refresh_token|code|key|secret|password|authorization)=([^&\s"'#]+)/gi,
      "$1=[redacted]"
    );
}
