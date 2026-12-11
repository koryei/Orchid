/**
 * Shared runtime primitives of the SDK: validation, redaction, sanitising,
 * path filling and the single-flight OAuth token cache.
 *
 * Kept in one module so every package operation reuses exactly one copy of
 * each primitive instead of inlining its own.
 */

/** A value accepted as a path parameter. */
export type PathValue = string | number;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const MAX_DEPTH = 16;
const MAX_NODES = 5_000;
const MAX_BYTES = 1_048_576;
const FORBIDDEN = new Set(["__proto__", "prototype", "constructor"]);
const TOKEN = /\b(?:bearer|basic)\s+[a-z0-9._~+/=-]+/gi;
const ENCODED = /%2e|%2f|%5c/i;
const UNSAFE_SEGMENT = /\.\.|[\/\\]/;
const UNSAFE_PATH = /%2e|%2f|%5c|\.\.|\\/i;

/** Remove credentials from a string before it is logged or thrown. */
export function redactSecrets(text: string): string {
  return text.replace(TOKEN, (match) => `${match.split(/\s+/)[0]} [redacted]`);
}

/**
 * Recursively neutralise prototype pollution payloads and reject
 * dangerous keys, deep nesting and oversized values.
 */
export function sanitizePayload(value: unknown, depth = 0, budget = { nodes: 0 }): unknown {
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new Error("Payload rejected: too many values");
  }
  if (depth > MAX_DEPTH) {
    throw new Error("Payload rejected: nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_BYTES) {
      throw new Error("Payload rejected: string too large");
    }
    return value;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizePayload(entry, depth + 1, budget));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (FORBIDDEN.has(key)) {
      throw new Error("Payload rejected: dangerous key");
    }
    target[key] = sanitizePayload(source[key], depth + 1, budget);
  }
  return target;
}

/** Serialise a request body after sanitising it. */
export function encodeBody(body: unknown): string {
  const text = JSON.stringify(sanitizePayload(body)) ?? "null";
  if (text.length > MAX_BYTES) {
    throw new Error("Payload rejected: body too large");
  }
  return text;
}

/** Validate a header name (no CRLF, no separators, RFC 7230 token only). */
export function safeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a header value (no CRLF injection, bounded length). */
export function safeHeaderValue(name: string, value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${safeHeaderName(name)}`);
  }
  if (value.length > 8_192) {
    throw new Error(`Header value too long: ${safeHeaderName(name)}`);
  }
  return value;
}

/** Validate a query-string key. */
export function safeQueryKey(key: string): string {
  if (!/^[A-Za-z0-9_$.-]+$/.test(key) || FORBIDDEN.has(key)) {
    throw new Error("Invalid query parameter name");
  }
  return key;
}

/** Validate a path segment and percent-encode it. */
export function encodeSegment(value: PathValue, label: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const unsafe = (): never => {
    throw new Error(`Unsafe path parameter: ${label}`);
  };
  if (/[\u0000-\u001f\u007f]/.test(raw)) {
    unsafe();
  }
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    unsafe();
  }
  const candidate = decoded === raw ? raw : decoded;
  if (UNSAFE_SEGMENT.test(candidate) || candidate === "." || ENCODED.test(raw)) {
    unsafe();
  }
  return encodeURIComponent(raw);
}

/** Fill the `{name}` placeholders of a path template from a parameter bag. */
export function fillPath(template: string, params: object): string {
  const bag = params as Record<string, unknown>;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) =>
    encodeSegment(String(bag[name] ?? ""), name)
  );
}

/** Reject traversal, encoded separators and non-API paths. */
export function normalizePath(path: string): string {
  const raw = path.startsWith("/") ? path : `/${path}`;
  if (UNSAFE_PATH.test(raw)) {
    throw new Error("Unsafe request path");
  }
  const normalized = raw.replace(/\/{2,}/g, "/");
  if (!normalized.startsWith("/subscriptions/")) {
    throw new Error("Unsafe request path: not an API path");
  }
  return normalized;
}

/** Await a delay without pulling in any runtime dependency. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parse a JSON body, tolerating the empty body of 204/202 responses. */
export function decode<T>(text: string): T {
  if (text.length === 0) {
    return undefined as T;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError("Malformed JSON response", 200, undefined);
  }
}

/**
 * Single-flight cache for OAuth access tokens.
 *
 * Concurrent callers share one in-flight refresh, so a token rotation can
 * never race itself into issuing several refreshes (or handing a half
 * rotated token to a request). A rejected refresh is dropped instead of
 * being memoised, so the next caller retries, and rejection messages are
 * redacted before they leave the cache.
 */
export class TokenCache {
  private readonly refreshToken: () => Promise<string>;
  private inFlight: Promise<string> | undefined;

  constructor(refreshToken: () => Promise<string>) {
    this.refreshToken = refreshToken;
  }

  /** Resolve the current token, refreshing at most once per concurrent burst. */
  get(): Promise<string> {
    if (this.inFlight === undefined) {
      this.inFlight = Promise.resolve()
        .then(() => this.refreshToken())
        .then(
          (token) => {
            this.inFlight = undefined;
            return token;
          },
          (error: unknown) => {
            this.inFlight = undefined;
            throw new Error(redactSecrets(error instanceof Error ? error.message : String(error)));
          }
        );
    }
    return this.inFlight;
  }
}
