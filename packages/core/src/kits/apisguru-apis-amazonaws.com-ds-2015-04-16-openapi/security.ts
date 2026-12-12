/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper fails closed: unsafe input raises {@link UnsafeInputError}, and
 * error messages never echo the offending value so credentials can not leak
 * into errors or logs.
 */

const DEFAULT_MAX_DEPTH = 32;
const DEFAULT_MAX_NODES = 100_000;
const DEFAULT_MAX_STRING_LENGTH = 5_000_000;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "__proto__",
  "connection",
  "content-length",
  "constructor",
  "host",
  "prototype",
  "transfer-encoding",
  "upgrade",
]);

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_VALUE_UNSAFE = /[\r\n\u0000]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const SAFE_SEGMENT = /^[A-Za-z0-9._~-]+$/;
const SECRET_KEY = /((?:password|passwd|secret|token|authorization|credential)[A-Za-z0-9_-]*[ \t]*[=:][ \t]*)([^\n\r]+)/gi;

/** Raised when input would escape the SDK's safety envelope. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Limits applied while walking an untrusted payload. */
export interface PayloadLimits {
  maxDepth?: number;
  maxNodes?: number;
  maxStringLength?: number;
}

/**
 * Masks anything that looks like a credential assignment, so tokens can never
 * reach an error message or a log line.
 */
export function redactSecrets(text: string): string {
  return text.replace(SECRET_KEY, (_match: string, prefix: string) => `${prefix}[REDACTED]`);
}

/**
 * Validates one HTTP header pair. Control characters (CR/LF/NUL) and
 * connection-level or prototype-related names are rejected outright.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new UnsafeInputError("Refusing unsafe header name");
  }
  if (HEADER_VALUE_UNSAFE.test(value)) {
    throw new UnsafeInputError(`Refusing unsafe value for header ${name}`);
  }
}

/**
 * Validates one URL path segment: rejects empty, oversized, dot segments and
 * any encoding that could smuggle a separator or traversal sequence.
 */
export function assertSafePathSegment(segment: string): string {
  if (segment.length === 0 || segment.length > 128) {
    throw new UnsafeInputError("Refusing unsafe path segment");
  }
  if (!SAFE_SEGMENT.test(segment) || segment === "." || segment === "..") {
    throw new UnsafeInputError("Refusing unsafe path segment");
  }
  return segment;
}

/** Whether a raw path is free of traversal encodings and control characters. */
export function isSafePath(path: string): boolean {
  if (path.includes("\\") || CONTROL_CHARS.test(path) || ENCODED_TRAVERSAL.test(path)) {
    return false;
  }
  const head = path.split(/[?#]/)[0] ?? "";
  return !head.split("/").some((segment) => segment === "." || segment === "..");
}

/**
 * Returns a defensive copy of `value` with prototype-polluting keys removed,
 * rejecting cyclic, oversized or excessively nested input.
 */
export function hardenPayload<T>(value: T, limits: PayloadLimits = {}): T {
  const maxDepth = limits.maxDepth ?? DEFAULT_MAX_DEPTH;
  const maxNodes = limits.maxNodes ?? DEFAULT_MAX_NODES;
  const maxStringLength = limits.maxStringLength ?? DEFAULT_MAX_STRING_LENGTH;
  const path = new WeakSet<object>();
  let nodes = 0;

  const walk = (input: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new UnsafeInputError("Refusing oversized payload");
    }
    if (depth > maxDepth) {
      throw new UnsafeInputError("Refusing excessively nested payload");
    }
    if (typeof input === "string") {
      if (input.length > maxStringLength) {
        throw new UnsafeInputError("Refusing oversized string value");
      }
      return input;
    }
    if (input === null || typeof input !== "object") {
      return input;
    }
    if (path.has(input)) {
      throw new UnsafeInputError("Refusing cyclic payload");
    }
    path.add(input);
    try {
      if (Array.isArray(input)) {
        return input.map((item) => walk(item, depth + 1));
      }
      const out: Record<string, unknown> = {};
      for (const [key, child] of Object.entries(input)) {
        if (FORBIDDEN_KEYS.has(key)) {
          continue;
        }
        out[key] = walk(child, depth + 1);
      }
      return out;
    } finally {
      path.delete(input);
    }
  };

  return walk(value, 0) as T;
}

/** Supplies a bearer token, possibly refreshing it on demand. */
export interface TokenProvider {
  getToken(): Promise<string>;
}

/**
 * Single-flight token provider: concurrent callers share one refresh, so a
 * burst of requests can never race and invalidate each other's token.
 *
 * Invalidation is generation-based: a refresh that was started before the
 * last `invalidate()` may still resolve for the callers already waiting on it,
 * but it can never repopulate the cache, and later callers always start a
 * fresh refresh instead of joining the stale one.
 */
export class SingleFlightTokenProvider implements TokenProvider {
  private readonly refreshToken: () => Promise<string>;
  private cached: string | null = null;
  private inflight: Promise<string> | null = null;
  private generation = 0;
  private inflightGeneration = -1;

  constructor(refreshToken: () => Promise<string>) {
    this.refreshToken = refreshToken;
  }

  /** Returns the cached token, or joins the one in-flight refresh. */
  getToken(): Promise<string> {
    if (this.cached !== null) {
      return Promise.resolve(this.cached);
    }
    if (this.inflight === null) {
      const generation = this.generation;
      this.inflightGeneration = generation;
      this.inflight = this.refreshToken().then(
        (token: string) => {
          if (this.inflightGeneration === generation) {
            this.cached = token;
            this.inflight = null;
          }
          return token;
        },
        (error: unknown) => {
          if (this.inflightGeneration === generation) {
            this.inflight = null;
          }
          throw error;
        }
      );
    }
    return this.inflight;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.cached = null;
    this.inflight = null;
    this.inflightGeneration = -1;
    this.generation += 1;
  }
}
