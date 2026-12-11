/**
 * Input-hardening helpers shared by the zero-dependency SDK client and the
 * semantic MCP server: SSRF/path-traversal guards, header-injection guards and
 * bounded JSON traversal that is immune to stack or regex blow-ups.
 */

/** Maximum accepted nesting depth of a JSON request body. */
export const MAX_JSON_DEPTH = 12;
/** Maximum accepted number of JSON nodes in a request body. */
export const MAX_JSON_NODES = 2048;
/** Maximum accepted length of a single JSON string value. */
export const MAX_STRING_LENGTH = 4096;
/** Maximum accepted length of a path parameter or JSON object key. */
export const MAX_PATH_SEGMENT_LENGTH = 512;

const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** True when the string contains ASCII control characters (CR, LF, NUL, ...). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHAR.test(value);
}

/** True for keys that can mutate an object prototype when assigned. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.includes(key);
}

/** Percent-decode a value, falling back to the raw value when it is malformed. */
function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Rejects empty values, control characters, over-long values and dot segments
 * (`.`, `..`, `%2e%2e`, `%2e%2e%2f`, ...) so a parameter can never escape its
 * segment or reach another origin, even after a downstream decode.
 */
export function assertSafePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  const decoded = decodeOnce(value);
  const hasDotSegment = (candidate: string): boolean =>
    candidate === "." ||
    candidate === ".." ||
    candidate.includes("..") ||
    candidate.split(/[/\\]/).some((part) => part === "." || part === "..");
  if (hasDotSegment(value) || hasDotSegment(decoded)) {
    throw new Error(`Invalid path parameter (dot segment): ${label}`);
  }
  if (decoded.includes("/") && !value.includes("/")) {
    throw new Error(`Invalid path parameter (encoded separator): ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name against the HTTP token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value, rejecting CRLF and other control characters. */
export function assertSafeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (hasControlChars(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a query-string value, rejecting control characters. */
export function assertSafeQueryValue(key: string, value: string): string {
  if (hasControlChars(value)) {
    throw new Error(`Invalid control character in query parameter: ${key}`);
  }
  return value;
}

/** Mask bearer tokens and Azure keys that could leak through error messages. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(bearer\s+)[^\s"']+/gi, "$1[REDACTED]")
    .replace(
      /((?:authorizationKey|sharedKey|serviceKey|accessToken|api-?key)\s*["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi,
      "$1[REDACTED]"
    );
}

/** Limits applied while inspecting untrusted JSON. */
export interface JsonGuardLimits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxStringLength?: number;
}

/**
 * Inspect untrusted JSON without recursion on adversarial input.
 *
 * Returns a human readable problem description, or `null` when the value is
 * safe: bounded depth, bounded node count, bounded string length and no
 * prototype-polluting keys.
 */
export function findUnsafeJson(value: unknown, limits: JsonGuardLimits = {}): string | null {
  const maxDepth = limits.maxDepth ?? MAX_JSON_DEPTH;
  const maxNodes = limits.maxNodes ?? MAX_JSON_NODES;
  const maxStringLength = limits.maxStringLength ?? MAX_STRING_LENGTH;
  const pending: { entry: unknown; depth: number }[] = [{ entry: value, depth: 0 }];
  let nodes = 0;
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current) break;
    nodes += 1;
    if (nodes > maxNodes) return "payload exceeds the maximum node count";
    if (current.depth > maxDepth) return "payload exceeds the maximum nesting depth";
    const entry = current.entry;
    if (typeof entry === "string") {
      if (entry.length > maxStringLength) return "payload contains an oversized string";
      continue;
    }
    if (entry === null || typeof entry !== "object") continue;
    if (Array.isArray(entry)) {
      for (const item of entry) pending.push({ entry: item, depth: current.depth + 1 });
      continue;
    }
    const record = entry as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isDangerousKey(key)) return `payload contains a forbidden key: ${key}`;
      if (key.length > MAX_PATH_SEGMENT_LENGTH) return "payload contains an oversized key";
      pending.push({ entry: record[key], depth: current.depth + 1 });
    }
  }
  return null;
}

/**
 * Deep-copy a JSON payload for transmission, dropping prototype-polluting keys
 * and refusing payloads that exceed the depth guard.
 */
export function sanitizeJsonPayload(value: unknown): unknown {
  const walk = (entry: unknown, depth: number): unknown => {
    if (entry === null || typeof entry !== "object") return entry;
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("Request payload exceeds the maximum nesting depth");
    }
    if (entry instanceof Date) return entry.toISOString();
    if (Array.isArray(entry)) return entry.map((item) => walk(item, depth + 1));
    const source = entry as Record<string, unknown>;
    const target: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isDangerousKey(key)) continue;
      target[key] = walk(source[key], depth + 1);
    }
    return target;
  };
  return walk(value, 0);
}
