/**
 * Hardening primitives shared by the SDK client and the MCP server:
 * SSRF and path-traversal guards, header sanitisation, prototype-pollution
 * filtering, payload bounds, secret redaction and single-flight token refresh.
 */

/** Maximum length accepted for a single query or form value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Maximum length accepted for an endpoint path. */
export const MAX_PATH_LENGTH = 512;

/** Maximum nesting depth accepted in JSON payloads. */
export const MAX_JSON_DEPTH = 24;

/** Maximum serialized size accepted for an MCP tool input. */
export const MAX_INPUT_BYTES = 64 * 1024;

/** Maximum nesting depth accepted for an MCP tool input. */
export const MAX_INPUT_DEPTH = 8;

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const TRAVERSAL = /(?:\.\.|%2e|%2f|%5c|\\|\/\/)/i;

/** Names of keys whose values must never be echoed back in an error payload. */
const SECRET_KEY = /(?:api[_-]?key|access[_-]?token|refresh[_-]?token|auth|credential|password|secret|token)/i;

const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "expect",
  "host",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);

/** Throw when a parameter name could poison an object prototype. */
export function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Unsafe parameter name: ${key}`);
  }
}

/** Throw when a scalar parameter is oversized or carries control characters. */
export function assertSafeScalar(value: string, label: string): void {
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`${label} exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
}

/** Throw when an endpoint path is oversized, relative or attempts traversal. */
export function assertSafePath(path: string): void {
  if (path.length === 0 || path.length > MAX_PATH_LENGTH) {
    throw new Error(`Invalid path length: ${path.length}`);
  }
  if (!path.startsWith("/")) {
    throw new Error("Path must be absolute");
  }
  if (TRAVERSAL.test(path)) {
    throw new Error("Path traversal blocked");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Path contains control characters");
  }
}

/** Parse and validate an API root, rejecting credentials, fragments and non-HTTP schemes. */
export function parseBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.hash.length > 0) {
    throw new Error("Base URL must not contain a fragment");
  }
  return url;
}

/** Validate a header name and reject hop-by-hop or request-smuggling headers. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name}`);
  }
  return name;
}

/** Reject CRLF and control characters inside a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping prototype-poisoning keys and enforcing
 * a maximum nesting depth.
 */
export function sanitizeJson<T>(value: T, depth = 0): T {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting depth exceeded");
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => sanitizeJson(item, depth + 1)) as T;
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(source[key], depth + 1);
    }
    return out as T;
  }
  return value;
}

/** Redact credentials, bearer tokens and API keys from a message before it is logged. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(bearer|basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]")
    .replace(
      /\b(api[_-]?key|access[_-]?token|refresh[_-]?token|token|secret|password|authorization)(\s*(?:[=:]\s*|\s+))("[^"]*"|'[^']*'|[^\s&,;]+)/gi,
      "$1$2[redacted]"
    );
}

/** Recursively redact every string of an error payload. */
export function sanitizeErrorBody(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    return undefined;
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => sanitizeErrorBody(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      const safeKey = redactSecrets(key);
      out[safeKey] = SECRET_KEY.test(key) ? "[redacted]" : sanitizeErrorBody(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

function assertDepth(value: unknown, depth: number): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input nesting depth exceeded");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertDepth(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const item of Object.values(value as Record<string, unknown>)) {
      assertDepth(item, depth + 1);
    }
  }
}

/** Bound the size and nesting depth of untrusted MCP tool input. */
export function assertInputBounds(input: unknown): void {
  assertDepth(input, 0);
  let size = 0;
  try {
    size = JSON.stringify(input)?.length ?? 0;
  } catch {
    throw new Error("Input is not serializable");
  }
  if (size > MAX_INPUT_BYTES) {
    throw new Error(`Input exceeds ${MAX_INPUT_BYTES} bytes`);
  }
}

/**
 * Single-flight token cache: concurrent refreshes share one provider call and
 * a stale token can never invalidate a fresher one.
 */
export class TokenVault {
  private readonly provider: () => Promise<string>;
  private token: string | null = null;
  private pending: Promise<string> | null = null;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  /** Current token, refreshing once when absent or when `stale` is still current. */
  get(stale?: string): Promise<string> {
    if (stale !== undefined && this.token === stale) {
      this.token = null;
    }
    if (this.token !== null) {
      return Promise.resolve(this.token);
    }
    if (this.pending !== null) {
      return this.pending;
    }
    const pending = this.provider().then(
      (fresh) => {
        this.token = fresh;
        this.pending = null;
        return fresh;
      },
      (error: unknown) => {
        this.pending = null;
        throw error;
      }
    );
    this.pending = pending;
    return pending;
  }
}

/** True when the optional signal exists and has already been aborted. */
export function isAborted(signal?: AbortSignal): boolean {
  return signal !== undefined && signal.aborted;
}
