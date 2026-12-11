/**
 * Defence-in-depth primitives shared by the SDK client and the MCP server.
 *
 * Every helper here is written to REFUSE hostile input rather than to repair
 * it silently: header/CRLF injection, path traversal, SSRF host overrides,
 * prototype pollution, unbounded payloads, and secret leakage in messages.
 */

/** Keys that can mutate an object prototype when merged or assigned. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Hosts that must never be reachable from an SDK base URL (SSRF). */
const BLOCKED_HOSTS: ReadonlySet<string> = new Set([
  "0.0.0.0",
  "::",
  "::1",
  "[::]",
  "[::1]",
  "169.254.169.254",
  "metadata",
  "metadata.google.internal",
]);

/** Maximum length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 256;
/** Maximum length of a header or query value. */
export const MAX_HEADER_VALUE_LENGTH = 8192;
/** Maximum nesting depth accepted by the MCP input guard. */
export const MAX_INPUT_DEPTH = 16;
/** Maximum number of nodes accepted by the MCP input guard. */
export const MAX_INPUT_NODES = 5000;
/** Maximum length of a single string accepted by the MCP input guard. */
export const MAX_INPUT_STRING = 20000;
/** Maximum total string payload accepted by the MCP input guard. */
export const MAX_INPUT_BYTES = 100000;

/** Error raised when hostile input is refused (never retried by the client). */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const HEADER_NAME_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_RE = /[\u0000-\u001f\u007f]/;

/** True when `key` could pollute an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Validate an HTTP header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  return name;
}

/** Validate an HTTP header value: no CR, LF, NUL or other control bytes. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (CONTROL_RE.test(value)) {
    throw new SecurityError(`Invalid control character in header value for ${name}`);
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new SecurityError(`Header value too long for ${name}`);
  }
  return value;
}

/** Decode a value repeatedly so double-encoded traversal cannot slip through. */
function fullyDecode(raw: string): string {
  let current = raw;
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

/** True when a value is a safe single URL path segment. */
export function isSafePathSegment(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PATH_PARAM_LENGTH) return false;
  if (CONTROL_RE.test(value)) return false;
  const decoded = fullyDecode(value);
  if (CONTROL_RE.test(decoded)) return false;
  return !(
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("%")
  );
}

/** Encode a path parameter, refusing traversal and separator injection. */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new SecurityError("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new SecurityError("Path parameter too long");
  }
  if (!isSafePathSegment(raw)) {
    throw new SecurityError("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Validate a query parameter name/value pair. */
export function sanitizeQueryParam(
  name: string,
  value: string | number | boolean
): readonly [string, string] {
  if (isUnsafeKey(name)) {
    throw new SecurityError("Unsafe query parameter name");
  }
  if (!HEADER_NAME_RE.test(name)) {
    throw new SecurityError("Invalid query parameter name");
  }
  const raw = String(value);
  if (CONTROL_RE.test(raw)) {
    throw new SecurityError("Unsafe query parameter value");
  }
  if (raw.length > MAX_HEADER_VALUE_LENGTH) {
    throw new SecurityError("Query parameter value too long");
  }
  return [name, raw] as const;
}

/** Validate a base URL: http(s) only, no credentials, no SSRF hosts. */
export function assertSafeBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new SecurityError("Credentials in URL are not allowed");
  }
  const host = url.hostname.toLowerCase();
  if (
    BLOCKED_HOSTS.has(host) ||
    host.endsWith(".internal") ||
    host.startsWith("169.254.") ||
    host.startsWith("127.") ||
    host === "localhost"
  ) {
    throw new SecurityError("Blocked SSRF target host");
  }
  return url;
}

/** Deep-copy JSON-compatible data while dropping prototype-polluting keys. */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_INPUT_DEPTH) {
    throw new SecurityError("JSON payload nested too deeply");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJsonValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isUnsafeKey(key)) continue;
      out[key] = sanitizeJsonValue(entry, depth + 1);
    }
    return out;
  }
  return value;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /(Basic\s+)[A-Za-z0-9+/=]+/gi,
  /((?:token|secret|password|api[-_]?key)["']?\s*[=:]\s*["']?)[^\s"',&}]+/gi,
];

/** Mask credentials so they can never reach a log or an error message. */
export function redactSecrets(message: string): string {
  let out = message;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "$1[redacted]");
  }
  return out;
}

/**
 * Reject oversized, deeply nested or prototype-polluting MCP input before it
 * ever reaches a Zod schema (denial-of-service and pollution guard).
 */
export function assertBoundedInput(input: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  let bytes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) break;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new SecurityError("MCP input has too many values");
    }
    if (item.depth > MAX_INPUT_DEPTH) {
      throw new SecurityError("MCP input nested too deeply");
    }
    const value = item.value;
    if (typeof value === "string") {
      if (value.length > MAX_INPUT_STRING) {
        throw new SecurityError("MCP input string too long");
      }
      bytes += value.length;
      if (bytes > MAX_INPUT_BYTES) {
        throw new SecurityError("MCP input payload too large");
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
        if (isUnsafeKey(key)) {
          throw new SecurityError("MCP input contains an unsafe key");
        }
        stack.push({ value: entry, depth: item.depth + 1 });
      }
    }
  }
}

/** Coalesce concurrent callers onto a single in-flight async task. */
export class SingleFlight<T> {
  private pending: Promise<T> | null = null;
  private runs = 0;

  /** Number of times the underlying task actually executed. */
  get executions(): number {
    return this.runs;
  }

  /** True while a task is in flight. */
  get inFlight(): boolean {
    return this.pending !== null;
  }

  /** Run `task`, sharing one execution between all concurrent callers. */
  run(task: () => Promise<T>): Promise<T> {
    if (this.pending === null) {
      this.runs += 1;
      this.pending = task().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }
}

/**
 * Eagerly reject SSRF-prone origins (metadata, loopback, link-local, .internal)
 * without enforcing the protocol: the protocol is validated when a URL is
 * actually built, so an unsupported protocol keeps failing at request time.
 */
export function assertNoSsrfHost(raw: string): void {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return;
  }
  assertSafeBaseUrl(raw);
}
