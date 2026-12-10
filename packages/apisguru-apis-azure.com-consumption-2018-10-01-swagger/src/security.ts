/**
 * Hostile-input hardening shared by the Orchid SDK client and the MCP server.
 *
 * Every guard here is pure and dependency free so it can be tree-shaken into
 * the zero-dependency SDK bundle:
 *
 * - path parameters are decoded (repeatedly) and rejected when they smuggle
 *   separators, dot segments or control characters;
 * - header names/values reject CRLF and control characters;
 * - JSON payloads drop `__proto__`, `constructor` and `prototype` keys and are
 *   bounded in depth so a hostile document cannot exhaust the stack;
 * - error text is redacted so bearer tokens and signed query strings never
 *   reach logs.
 */

/** Maximum accepted length of a single path parameter or string argument. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum accepted length of a free-form string argument. */
export const MAX_TEXT_LENGTH = 1024;

/** Maximum accepted nesting depth of a JSON payload. */
export const MAX_JSON_DEPTH = 64;

/** Maximum accepted nesting depth of an MCP tool request body. */
export const MAX_BODY_DEPTH = 16;

/** Maximum accepted node count of an MCP tool request body. */
export const MAX_BODY_NODES = 512;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const REDACTION_RULES: readonly (readonly [RegExp, string])[] = [
  [/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]"],
  [/\b(sig|token|access_token|refresh_token|key|secret|password|code)=[^&\s"']+/gi, "$1=[REDACTED]"],
];

/** True when the string contains an ASCII control character. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/** True for keys that can rewrite an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject CRLF and control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (hasControlChars(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Decode a percent-encoded value up to three times (nested encodings). */
export function decodeRepeatedly(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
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
 * Validate one path parameter without encoding it.
 *
 * Encoded traversal (`%2e%2e`, `%2f`, `%5c`) is decoded first so it cannot slip
 * past the checks.
 */
export function assertSafePathParam(name: string, value: string): void {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  const decoded = decodeRepeatedly(value);
  if (/[\\/]/.test(decoded)) {
    throw new Error(`Invalid path separator in path parameter: ${name}`);
  }
  if (decoded === "." || decoded === ".." || decoded.includes("../") || decoded.includes("..\\")) {
    throw new Error(`Invalid path traversal sequence in path parameter: ${name}`);
  }
}

/** Validate and percent-encode one path parameter exactly once. */
export function sanitizePathParam(name: string, value: string): string {
  assertSafePathParam(name, value);
  return encodeURIComponent(value);
}

/**
 * Deep-copy JSON data while dropping prototype-polluting keys.
 *
 * Throws once {@link MAX_JSON_DEPTH} is exceeded so a hostile document cannot
 * exhaust the call stack.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(child, depth + 1);
    }
    return out;
  }
  return value;
}

/** First prototype-polluting key found anywhere in the value, or `null`. */
export function findForbiddenKey(value: unknown): string | null {
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
    } else if (current !== null && typeof current === "object") {
      for (const [key, child] of Object.entries(current)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return key;
        }
        stack.push(child);
      }
    }
  }
  return null;
}

/** Bounded shape measurement of a JSON value. */
export interface JsonShape {
  readonly depth: number;
  readonly nodes: number;
}

/**
 * Measure depth and node count without recursion.
 *
 * Returns `Number.MAX_SAFE_INTEGER` as the depth as soon as `maxNodes` is
 * exceeded, which keeps adversarial megabyte payloads O(maxNodes).
 */
export function measureJson(value: unknown, maxNodes: number): JsonShape {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 1 }];
  let depth = 0;
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      return { depth: Number.MAX_SAFE_INTEGER, nodes };
    }
    if (entry.depth > depth) {
      depth = entry.depth;
    }
    if (Array.isArray(entry.value)) {
      for (const item of entry.value) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    } else if (entry.value !== null && typeof entry.value === "object") {
      for (const item of Object.values(entry.value)) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
    }
  }
  return { depth, nodes };
}

/** Reject dot segments in a resolved pathname. */
export function assertNoDotSegments(pathname: string): void {
  for (const segment of pathname.split("/")) {
    let decoded = segment;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      decoded = segment;
    }
    if (decoded === "." || decoded === "..") {
      throw new Error("Path traversal segment blocked");
    }
  }
}

/** Reject any URL whose origin differs from the configured base origin. */
export function assertSameOrigin(url: URL, baseUrl: string): void {
  if (url.origin !== new URL(baseUrl).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/** Mask bearer credentials and signed query parameters in free-form text. */
export function redactSecrets(message: string): string {
  let out = message;
  for (const [pattern, replacement] of REDACTION_RULES) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
