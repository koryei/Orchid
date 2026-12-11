/**
 * Hostile-input hardening primitives for the IX-API SDK.
 *
 * Every helper either returns a neutralised value or throws a plain `Error`
 * whose message never contains the offending input (so bearer tokens, secrets
 * and payload fragments can never leak into logs).
 */

/** Maximum accepted length of a single path parameter. */
const MAX_PATH_PARAM_LENGTH = 256;

/** Maximum number of nodes accepted in a JSON payload. */
const MAX_PAYLOAD_NODES = 10_000;

/** Maximum nesting depth accepted in a JSON payload. */
const MAX_PAYLOAD_DEPTH = 32;

/** Maximum length of a payload string or of the serialised payload. */
const MAX_PAYLOAD_CHARS = 1_000_000;

/** Keys that would mutate an object prototype when assigned. */
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Encoded separators / NUL that enable traversal once decoded. */
const ENCODED_DANGER = /%(?:2e|2f|5c|252e|252f|2525|00|c0%af|e0%80%af)/i;

/** Path fragments that must never appear inside a path parameter. */
const PARAM_DANGER = new RegExp(`\\.\\.|[/\\\\]|${ENCODED_DANGER.source}`, "i");

/** Path fragments that must never appear in the static part of a route. */
const ROUTE_DANGER = new RegExp(`\\.\\.|\\\\|${ENCODED_DANGER.source}`, "i");

/** Header names that callers may not override. */
const RESERVED_HEADERS = new Set<string>(["authorization", "content-length", "host"]);

/** Control characters (including CR/LF) that enable header injection. */
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;

/** A URL that starts with a scheme and authority. */
const ORIGIN_PATTERN = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Scheme-relative URLs, userinfo tricks and control characters. */
const HOST_OVERRIDE_PATTERN = /^\s*(?:[a-z][a-z0-9+.-]*:)?\/\/|@|[\u0000-\u001f]/i;

function assertRoute(path: string): void {
  if (typeof path !== "string" || !path.startsWith("/")) {
    throw new Error("Invalid endpoint path");
  }
  const staticPart = path.replace(/\{[^}]+\}/g, "");
  if (ROUTE_DANGER.test(staticPart) || CONTROL_CHAR_PATTERN.test(staticPart)) {
    throw new Error("Invalid endpoint path");
  }
}

/**
 * Validate and encode one path parameter.
 *
 * Rejects traversal sequences (`..`, `%2e%2e`), encoded or literal slashes,
 * NUL/control characters and oversized values.
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  if (PARAM_DANGER.test(raw) || CONTROL_CHAR_PATTERN.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  const encoded = encodeURIComponent(raw);
  if (encoded.includes("/") || encoded.includes("\\") || /%2e|%2f|%5c/i.test(encoded)) {
    throw new Error("Unsafe path parameter");
  }
  return encoded;
}

/** Expand `{param}` placeholders of a known endpoint path. */
export function expandPath(path: string, params: Record<string, string | number> = {}): string {
  assertRoute(path);
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
}

/** Resolve an endpoint path against a configured base URL (same-origin only). */
export function resolveUrl(baseUrl: string, path: string, query?: Record<string, unknown>): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  assertRoute(relative);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin || url.host !== base.host) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") continue;
    const joined = Array.isArray(value) ? value.join(",") : String(value);
    if (CONTROL_CHAR_PATTERN.test(key) || CONTROL_CHAR_PATTERN.test(joined)) {
      throw new Error("Invalid control character in query parameter");
    }
    url.searchParams.set(key, joined);
  }
  return url;
}

/** Reject CRLF/control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHAR_PATTERN.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value.trim();
}

/** Reject control characters, invalid tokens and reserved overrides in a header name. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name) || CONTROL_CHAR_PATTERN.test(name)) {
    throw new Error("Invalid header name");
  }
  if (RESERVED_HEADERS.has(name.toLowerCase())) {
    throw new Error("Reserved header cannot be overridden");
  }
  return name;
}

/** Validate a caller-supplied base URL (no credentials, http(s) only). */
export function sanitizeBaseUrl(value: string): string {
  if (HOST_OVERRIDE_PATTERN.test(value) && !ORIGIN_PATTERN.test(value)) {
    throw new Error("Invalid base URL");
  }
  const url = new URL(value);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username || url.password) {
    throw new Error("Credentials are not allowed in the base URL");
  }
  return value;
}

/**
 * Deep-copy a JSON-ish value rejecting `__proto__`, `constructor` and
 * `prototype` keys (prototype pollution) and enforcing depth/size limits
 * (denial of service).
 */
export function sanitizePayload(value: unknown): unknown {
  let nodes = 0;

  const walk = (input: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload too large");
    }
    if (input === undefined || input === null) {
      return null;
    }
    if (typeof input === "string") {
      if (input.length > MAX_PAYLOAD_CHARS) {
        throw new Error("Payload string too large");
      }
      return input;
    }
    if (typeof input === "number" || typeof input === "boolean") {
      return input;
    }
    if (typeof input !== "object") {
      throw new Error(`Unsupported payload type: ${typeof input}`);
    }
    if (depth >= MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    if (Array.isArray(input)) {
      return input.map((item) => walk(item, depth + 1));
    }
    const source = input as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Prototype pollution attempt blocked");
      }
      out[key] = walk(source[key], depth + 1);
    }
    return out;
  };

  const result = walk(value, 0);
  if ((JSON.stringify(result) ?? "").length > MAX_PAYLOAD_CHARS) {
    throw new Error("Payload too large");
  }
  return result;
}

/** Remove credential-looking fragments (bearer tokens, JWTs, api keys) from text. */
export function scrubSecrets(text: string): string {
  return text
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/\beyJ[A-Za-z0-9._-]{4,}/g, "[REDACTED]")
    .replace(
      /(?:api[_-]?key|api[_-]?secret|access[_-]?token|refresh[_-]?token)"?\s*[:=]\s*"?[^\s",}]+/gi,
      "[REDACTED]"
    );
}

/** Build an error message that carries no token material. */
export function safeMessage(error: unknown, fallback: string): string {
  if (!(error instanceof Error) || error.message.length === 0) {
    return fallback;
  }
  const scrubbed = scrubSecrets(error.message);
  return scrubbed.length > 0 ? scrubbed : fallback;
}

/** Single-flight guard serialising concurrent refreshes of the same token. */
export class RefreshMutex {
  private pending: Promise<unknown> | null = null;

  private executions = 0;

  /** Number of task executions so far (1 means concurrent callers were coalesced). */
  get runs(): number {
    return this.executions;
  }

  /** Execute `task` at most once for concurrent callers, sharing the result. */
  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.pending) {
      return this.pending as Promise<T>;
    }
    const started = (async () => {
      this.executions += 1;
      return task();
    })();
    this.pending = started;
    try {
      return (await started) as T;
    } finally {
      this.pending = null;
    }
  }
}
