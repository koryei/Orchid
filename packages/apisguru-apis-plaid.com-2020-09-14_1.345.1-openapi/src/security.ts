/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper here is written to *refuse* the attack rather than to sanitise
 * it silently: callers get a thrown `SecurityError` (or a Zod failure) so a
 * malicious payload can never reach `fetch`, a header set, or a prototype.
 */

/** Error raised when hostile input is detected and refused. */
export class SecurityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

/** Keys that are never allowed to be assigned on a fresh object (prototype pollution). */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "prototype",
  "constructor",
]);

/** Maximum JSON depth accepted from a caller or a tool input. */
export const MAX_DEPTH = 32;

/** Maximum number of nodes accepted in one JSON document. */
export const MAX_NODES = 100_000;

/** Maximum encoded body size in bytes. */
export const MAX_BODY_BYTES = 8 * 1024 * 1024;

/** Maximum length of a single path segment. */
const MAX_SEGMENT = 512;

const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const TOKEN_CHARS_RE = /[A-Za-z0-9._~+/=-]{8,}/;

/**
 * Reject values carrying CR/LF (header injection), NUL bytes or other control
 * characters that could split a header or a request line.
 */
export function assertSafeHeaderValue(value: string, label = "header"): string {
  if (/[\r\n]/.test(value)) {
    throw new SecurityError("CRLF_INJECTION", `Invalid CRLF sequence in ${label} value`);
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new SecurityError("CONTROL_CHARS", `Control characters are not allowed in ${label} value`);
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new SecurityError("BAD_HEADER_NAME", `Invalid header name: ${name.slice(0, 64)}`);
  }
  return name;
}

/**
 * Validate an OpenAPI path template (or a concrete request path).
 *
 * Refuses `..` segments, percent-encoded traversal (`%2e%2e`, `%2f`, `%5c`),
 * backslashes, NUL bytes, protocol-relative paths (`//evil.test`) and
 * absolute URLs smuggled in as a path.
 */
export function assertSafePath(path: string): string {
  if (path.length === 0 || path.length > 4096) {
    throw new SecurityError("BAD_PATH", "Path length out of range");
  }
  if (!path.startsWith("/")) {
    throw new SecurityError("BAD_PATH", "Path must be absolute (start with '/')");
  }
  if (path.startsWith("//")) {
    throw new SecurityError("SSRF_PATH", "Protocol-relative paths are not allowed");
  }
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new SecurityError("BAD_PATH", "Control characters are not allowed in a path");
  }
  if (path.includes("\\")) {
    throw new SecurityError("PATH_TRAVERSAL", "Backslashes are not allowed in a path");
  }
  let decoded = path;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new SecurityError("BAD_PATH", "Malformed percent-encoding in path");
  }
  for (const candidate of [path.toLowerCase(), decoded.toLowerCase()]) {
    if (candidate.includes("..") || candidate.includes("://")) {
      throw new SecurityError("PATH_TRAVERSAL", "Path traversal is not allowed");
    }
    if (candidate.includes("%2e") || candidate.includes("%2f") || candidate.includes("%5c")) {
      throw new SecurityError("PATH_TRAVERSAL", "Encoded path separators are not allowed");
    }
  }
  for (const segment of path.split("/")) {
    if (segment.length > MAX_SEGMENT) {
      throw new SecurityError("BAD_PATH", "Path segment too long");
    }
  }
  return path;
}

/**
 * Validate a single path-parameter value: bounded length, no control bytes, no
 * backslashes, no encoded separators and no traversal.
 */
export function assertSafeParamValue(value: string, name = "param"): string {
  if (value.length === 0 || value.length > MAX_SEGMENT) {
    throw new SecurityError("BAD_PARAM", `Path parameter ${name} has an invalid length`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value) || value.includes("\\")) {
    throw new SecurityError("BAD_PARAM", `Path parameter ${name} contains forbidden characters`);
  }
  const lower = value.toLowerCase();
  if (
    lower.includes("..") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c") ||
    lower.includes("://")
  ) {
    throw new SecurityError("PATH_TRAVERSAL", `Path parameter ${name} contains a traversal sequence`);
  }
  return value;
}

/**
 * Substitute `{name}` placeholders of an OpenAPI path template with validated,
 * percent-encoded parameter values, then re-validate the resulting path.
 */
export function fillPathParams(path: string, params: Readonly<Record<string, string>> = {}): string {
  const filled = path.replace(/\{([^{}]+)\}/g, (_match, rawName: string) => {
    const value = Object.prototype.hasOwnProperty.call(params, rawName) ? params[rawName] : undefined;
    if (typeof value !== "string") {
      throw new SecurityError("MISSING_PARAM", `Missing path parameter: ${rawName}`);
    }
    return encodeURIComponent(assertSafeParamValue(value, rawName));
  });
  return assertSafePath(filled);
}

/**
 * Validate a base URL: absolute, http(s) only, no credentials, no query or
 * hash, and no traversal in its pathname.
 */
export function assertSafeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new SecurityError("SSRF_ORIGIN", "Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new SecurityError("SSRF_ORIGIN", `Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new SecurityError("SSRF_ORIGIN", "Credentials are not allowed in the base URL");
  }
  if (parsed.search !== "" || parsed.hash !== "") {
    throw new SecurityError("SSRF_ORIGIN", "Query strings and fragments are not allowed in the base URL");
  }
  if (parsed.pathname.includes("..")) {
    throw new SecurityError("SSRF_ORIGIN", "Path traversal is not allowed in the base URL");
  }
  return parsed.origin;
}

/**
 * Walk an untrusted JSON value and refuse prototype-pollution keys, cycles,
 * excessive depth and excessive node counts.
 *
 * Returns the number of visited nodes so callers can budget payload size.
 */
export function assertSafeJson(value: unknown, maxDepth = MAX_DEPTH, maxNodes = MAX_NODES): number {
  const seen = new Set<object>();
  let nodes = 0;

  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new SecurityError("PAYLOAD_TOO_LARGE", "JSON payload has too many nodes");
    }
    if (depth > maxDepth) {
      throw new SecurityError("PAYLOAD_TOO_DEEP", "JSON payload is nested too deeply");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new SecurityError("CYCLIC_PAYLOAD", "JSON payload contains a cycle");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else {
      for (const key of Object.keys(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new SecurityError("PROTOTYPE_POLLUTION", `Forbidden key in JSON payload: ${key}`);
        }
        walk((node as Record<string, unknown>)[key], depth + 1);
      }
    }
    seen.delete(node);
  };

  walk(value, 0);
  return nodes;
}

/** Deep-copy a JSON value onto null-prototype containers, dropping nothing silently. */
export function cloneJsonSafe<T>(value: T): T {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneJsonSafe(item)) as unknown as T;
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new SecurityError("PROTOTYPE_POLLUTION", `Forbidden key in JSON payload: ${key}`);
    }
    out[key] = cloneJsonSafe((value as Record<string, unknown>)[key]);
  }
  return out as unknown as T;
}

/** Serialise a request body after validating depth, size and prototype safety. */
export function serializeBody(body: unknown, maxBytes = MAX_BODY_BYTES): string {
  assertSafeJson(body);
  const text = JSON.stringify(cloneJsonSafe(body)) ?? "null";
  if (text.length > maxBytes) {
    throw new SecurityError("PAYLOAD_TOO_LARGE", "Request body exceeds the size limit");
  }
  return text;
}

/**
 * Redact secrets from any message before it can reach a log, an error or a
 * tool result. Known secrets are removed verbatim; anything token-shaped is
 * replaced by a placeholder.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out.replace(TOKEN_CHARS_RE, "[REDACTED]");
}

/**
 * Request coalescing for OAuth-style token refresh: concurrent callers share
 * one in-flight refresh, and a rejected refresh never poisons later attempts.
 */
export class RefreshLock {
  private inflight: Promise<string> | null = null;

  /** Run (or join) the single in-flight refresh. */
  async refresh(factory: () => Promise<string>): Promise<string> {
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = factory().finally(() => {
      if (this.inflight === pending) {
        this.inflight = null;
      }
    });
    this.inflight = pending;
    return pending;
  }

  /** Number of refreshes currently in flight (0 or 1). */
  get pending(): boolean {
    return this.inflight !== null;
  }

  /** Drop the in-flight refresh (used by tests and by hard logout). */
  reset(): void {
    this.inflight = null;
  }
}
