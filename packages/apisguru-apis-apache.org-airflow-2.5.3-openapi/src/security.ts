/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Everything here is pure Web Standards with linear-time checks, so hostile
 * input (SSRF hosts, traversal segments, prototype-pollution keys, CRLF header
 * values, deeply nested JSON) is refused before it can reach `fetch`.
 */

/** JSON keys that can reach `Object.prototype` when merged into a plain object. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Names whose values must never appear in an error message or a log line. */
const SENSITIVE_NAMES: ReadonlySet<string> = new Set([
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "password",
  "api_key",
  "apikey",
  "secret",
  "client_secret",
  "authorization",
  "auth",
  "key",
  "signature",
]);

/** RFC 7230 token characters, the only bytes allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that must never reach a header or a path segment. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Absolute URL prefixes that turn a path parameter into an origin override. */
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Dangerous non-hierarchical schemes (script or local-file access). */
const DANGEROUS_SCHEME = /^(?:javascript|data|file|vbscript):/i;

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 1024;

/** Maximum accepted JSON nesting depth. */
export const MAX_JSON_DEPTH = 24;

/** Maximum accepted JSON node count. */
export const MAX_JSON_NODES = 4096;

/** True when `key` is a prototype-pollution vector. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Validates an HTTP header name, returning it unchanged when it is a token. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name.slice(0, 64))}`);
  }
  return name;
}

/** Validates an HTTP header value, refusing CR, LF and NUL injection. */
export function assertHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header value containing control characters");
  }
  return value;
}

/**
 * Removes credentials and sensitive query values from a URL so it can be
 * embedded in an error message safely.
 */
export function redactUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw.split("?")[0] ?? "";
  }
  url.username = "";
  url.password = "";
  for (const key of [...url.searchParams.keys()]) {
    if (SENSITIVE_NAMES.has(key.toLowerCase())) {
      url.searchParams.set(key, "REDACTED");
    }
  }
  return url.toString();
}

/** Decodes percent-escapes repeatedly (bounded) to expose double encoding. */
function fullyDecode(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round++) {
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
 * Returns a human readable problem when a path parameter could escape its
 * segment (traversal, control characters, absolute URL or host override), or
 * `undefined` when the value is safe.
 */
export function findUnsafePathValue(raw: string, name: string): string | undefined {
  if (raw.length === 0) {
    return `Path parameter "${name}" must not be empty`;
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    return `Path parameter "${name}" exceeds ${MAX_PATH_PARAM_LENGTH} characters`;
  }
  const decoded = fullyDecode(raw);
  if (CONTROL_CHARS.test(decoded)) {
    return `Path parameter "${name}" must not contain control characters`;
  }
  if (decoded.split(/[/\\]/).some((segment) => segment === ".." || segment === ".")) {
    return `Path parameter "${name}" must not contain traversal segments`;
  }
  if (decoded.startsWith("//") || ABSOLUTE_URL.test(decoded) || DANGEROUS_SCHEME.test(decoded)) {
    return `Path parameter "${name}" must not contain a URL or host override`;
  }
  return undefined;
}

/** Validates and percent-encodes one path parameter. */
export function assertSafePathValue(raw: string, name: string): string {
  const problem = findUnsafePathValue(raw, name);
  if (problem) {
    throw new Error(problem);
  }
  return encodeURIComponent(raw);
}

interface JsonBudget {
  nodes: number;
}

function inspectJson(value: unknown, depth: number, budget: JsonBudget): string | undefined {
  if (depth > MAX_JSON_DEPTH) {
    return `JSON payload exceeds the maximum nesting depth of ${MAX_JSON_DEPTH}`;
  }
  if (value === null || typeof value !== "object") {
    return undefined;
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    return `JSON payload exceeds the maximum node count of ${MAX_JSON_NODES}`;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const problem = inspectJson(item, depth + 1, budget);
      if (problem) {
        return problem;
      }
    }
    return undefined;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return `Refusing JSON key "${key}": prototype pollution vector`;
    }
    const problem = inspectJson(record[key], depth + 1, budget);
    if (problem) {
      return problem;
    }
  }
  return undefined;
}

/**
 * Returns a problem description when `value` carries a prototype-pollution key,
 * nests too deeply, or holds too many nodes; `undefined` when it is safe.
 */
export function findUnsafeJson(value: unknown): string | undefined {
  return inspectJson(value, 0, { nodes: 0 });
}

/** Throws unless `value` is a bounded, pollution-free JSON structure. */
export function assertSafeJson(value: unknown): void {
  const problem = findUnsafeJson(value);
  if (problem) {
    throw new Error(problem);
  }
}
