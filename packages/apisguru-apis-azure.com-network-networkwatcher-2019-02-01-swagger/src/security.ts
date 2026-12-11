/**
 * Hostile-input hardening shared by the SDK client, the MCP server and the
 * red-team regression suite: SSRF and origin checks, path traversal and CRLF
 * rejection, prototype-pollution and payload-depth inspection, secret
 * redaction, and a race-free token cache.
 */

/** Maximum nesting depth accepted for a request body or MCP tool input. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Maximum number of container nodes accepted in a payload. */
export const MAX_PAYLOAD_NODES = 10_000;
/** Maximum length accepted for a single string inside a payload. */
export const MAX_STRING_LENGTH = 100_000;
/** Maximum length accepted for one path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

const UNSAFE_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%(2e|2f|5c)/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const JWT = /\b[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;
const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /((?:access[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|api[_-]?key|password|authorization)["'\s:=]+)[^\s"',;}]+/gi,
  /\b[A-Za-z0-9+/]{40,}={0,2}\b/g,
];

const REDACTED = "[redacted]";

/** Removes credentials, bearer tokens, JWTs and long opaque blobs from text. */
export function redactSecrets(value: string): string {
  let out = value.replace(JWT, REDACTED);
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match: string, prefix?: string) =>
      typeof prefix === "string" ? `${prefix}${REDACTED}` : REDACTED
    );
  }
  return out;
}

/**
 * Rejects traversal, encoded traversal, control characters and oversized
 * values in a path parameter. Returns the value unchanged when it is safe.
 */
export function assertSafePathParam(value: string): string {
  const raw = String(value);
  if (
    raw.length === 0 ||
    raw.length > MAX_PATH_PARAM_LENGTH ||
    raw.includes("..") ||
    raw.includes("\\") ||
    CONTROL_CHARS.test(raw) ||
    ENCODED_TRAVERSAL.test(raw)
  ) {
    throw new Error(`Unsafe path parameter: ${redactSecrets(raw.slice(0, 64))}`);
  }
  return raw;
}

/** Validates and then percent-encodes a path parameter segment by segment. */
export function sanitizePathParam(value: string): string {
  return assertSafePathParam(value)
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/**
 * Inspects a decoded JSON payload for prototype-pollution keys, cycles,
 * excessive depth, excessive node counts and oversized strings.
 * Returns a human readable problem description, or undefined when safe.
 */
export function inspectPayload(value: unknown): string | undefined {
  const seen = new Set<object>();
  let nodes = 0;

  const walk = (current: unknown, depth: number): string | undefined => {
    if (depth > MAX_PAYLOAD_DEPTH) {
      return `Payload nesting exceeds ${MAX_PAYLOAD_DEPTH} levels`;
    }
    if (typeof current === "string") {
      return current.length > MAX_STRING_LENGTH ? "Payload string exceeds the maximum length" : undefined;
    }
    if (current === null || typeof current !== "object") {
      return undefined;
    }
    if (seen.has(current)) {
      return "Payload contains a circular reference";
    }
    seen.add(current);
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      return "Payload exceeds the maximum node count";
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (key.length > 256) {
        return "Payload key exceeds the maximum length";
      }
      if (UNSAFE_KEYS.includes(key)) {
        return `Unsafe object key: ${key}`;
      }
      const problem = walk(record[key], depth + 1);
      if (problem) {
        return problem;
      }
    }
    seen.delete(current);
    return undefined;
  };

  return walk(value, 0);
}

/** Throws when the payload is hostile (pollution keys, depth bombs, oversize). */
export function assertSafePayload(value: unknown): void {
  const problem = inspectPayload(value);
  if (problem) {
    throw new Error(problem);
  }
}

/** Rejects header names outside RFC 7230 and values containing CRLF or NUL. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${redactSecrets(name)}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Rejects credential-bearing, traversal-bearing or cross-origin base URLs. */
export function assertSafeUrl(url: URL, expectedOrigin: string): void {
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Credentials are not allowed in the base URL");
  }
  if (url.origin !== expectedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.pathname.includes("..") || url.pathname.includes("\\")) {
    throw new Error("Base URL path must not contain traversal segments");
  }
  if (/[\\\s]/.test(url.href)) {
    throw new Error("Base URL must not contain whitespace or backslashes");
  }
}

/** Minimal token source used by the race-free cache. */
export interface TokenSource {
  fetchToken(): Promise<string>;
}

/**
 * Caches one auth token and collapses concurrent refreshes into a single
 * in-flight request, so a burst of parallel calls cannot stampede the
 * identity endpoint or interleave half-refreshed tokens.
 */
export class TokenCache {
  private token: string | undefined;
  private pending: Promise<string> | undefined;
  private refreshes = 0;

  constructor(private readonly source: TokenSource) {}

  /** Number of refresh round-trips actually issued. */
  get refreshesPerformed(): number {
    return this.refreshes;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.token = undefined;
  }

  /** Returns the cached token, sharing one refresh across concurrent callers. */
  async get(): Promise<string> {
    if (this.token !== undefined) {
      return this.token;
    }
    let pending = this.pending;
    if (pending === undefined) {
      this.refreshes += 1;
      pending = this.source.fetchToken().then(
        (value: string) => {
          this.token = value;
          this.pending = undefined;
          return value;
        },
        (error: unknown) => {
          this.pending = undefined;
          const message = error instanceof Error ? error.message : String(error);
          throw new Error(redactSecrets(message));
        }
      );
      this.pending = pending;
    }
    return pending;
  }
}
