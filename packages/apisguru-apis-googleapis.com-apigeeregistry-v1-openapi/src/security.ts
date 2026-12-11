/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Everything here is deliberately dependency-free and linear-time so hostile
 * input cannot turn into a denial of service.
 */

/** Resource limits applied to untrusted MCP tool input. */
export interface InputLimits {
  readonly maxDepth: number;
  readonly maxKeys: number;
  readonly maxArrayLength: number;
  readonly maxStringLength: number;
}

/** Conservative defaults for a semantic MCP tool argument object. */
export const DEFAULT_INPUT_LIMITS: InputLimits = {
  maxDepth: 8,
  maxKeys: 512,
  maxArrayLength: 1024,
  maxStringLength: 65_536,
};

const POLLUTING_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** True for keys that would mutate an object prototype when assigned. */
export function isPollutingKey(key: string): boolean {
  return POLLUTING_KEYS.has(key);
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_UNSAFE = /[\r\n\u0000]/;

/**
 * Validate a header name/value pair and return the value.
 * Never echoes the value, so a secret can never end up in the message.
 */
export function assertSafeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (HEADER_UNSAFE.test(value)) {
    throw new Error(`Invalid CRLF or control character in header "${name}"`);
  }
  return value;
}

/** Validate a whole header map up front, before any retry loop starts. */
export function assertSafeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    out[name] = assertSafeHeader(name, value);
  }
  return out;
}

const SECRET_PARAM =
  /((?:access_token|oauth_token|id_token|api_key|key|Authorization|authorization)(?:=|%3D|: ))[^&\s"',]+/g;

/** Remove known secrets and token-shaped query values from a message. */
export function redactSecrets(message: string, secrets: Iterable<string> = []): string {
  let out = message;
  for (const secret of secrets) {
    if (typeof secret === "string" && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(SECRET_PARAM, "$1[redacted]");
}

const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;
const DOT_SEGMENTS: ReadonlySet<string> = new Set([".", ".."]);
const PATH_FORBIDDEN = /[\u0000-\u001f\u007f\\?#]/;

/** Encode one path segment, rejecting traversal and separator smuggling. */
export function encodePathSegment(segment: string): string {
  if (segment.length === 0) {
    throw new Error("Empty path segment rejected");
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(segment);
  } catch {
    throw new Error("Malformed percent-encoding in path segment");
  }
  if (DOT_SEGMENTS.has(decoded)) {
    throw new Error("Path traversal segment rejected");
  }
  if (decoded.includes("/") || decoded.includes("\\")) {
    throw new Error("Encoded path separator rejected");
  }
  if (PATH_FORBIDDEN.test(decoded)) {
    throw new Error("Illegal character in path segment");
  }
  return encodeURIComponent(segment);
}

/**
 * Encode a resource name for a URL path.
 * `/` separators are preserved, every other segment is validated and encoded,
 * and absolute URLs are refused outright (SSRF / origin override).
 */
export function encodeResourceName(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Resource name must be a non-empty string");
  }
  if (SCHEME.test(value)) {
    throw new Error("Absolute URL rejected in path parameter");
  }
  return value.split("/").map(encodePathSegment).join("/");
}

/**
 * Deep-copy a JSON body while dropping prototype-polluting keys and
 * rejecting cycles, non-JSON values and pathological nesting.
 */
export function sanitizeJson(value: unknown, maxDepth = 32): unknown {
  const seen = new WeakSet<object>();

  const walk = (current: unknown, depth: number): unknown => {
    if (depth > maxDepth) {
      throw new Error("JSON body exceeds maximum nesting depth");
    }
    if (current === null || typeof current !== "object") {
      const kind = typeof current;
      if (kind === "bigint" || kind === "function" || kind === "symbol") {
        throw new Error("Unsupported JSON value");
      }
      return current;
    }
    if (seen.has(current)) {
      throw new Error("Circular JSON body rejected");
    }
    seen.add(current);
    try {
      if (Array.isArray(current)) {
        const items: unknown[] = current;
        return items.map((item) => walk(item, depth + 1));
      }
      const source = current as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (isPollutingKey(key)) {
          continue;
        }
        out[key] = walk(source[key], depth + 1);
      }
      return out;
    } finally {
      seen.delete(current);
    }
  };

  return walk(value, 0);
}

/**
 * Reject oversized or deeply nested MCP input before a Zod schema sees it.
 * Every check is bounded by the limits, so hostile input costs linear time.
 */
export function assertBoundedInput(value: unknown, limits: InputLimits = DEFAULT_INPUT_LIMITS, depth = 0): void {
  if (depth > limits.maxDepth) {
    throw new Error("Input exceeds maximum nesting depth");
  }
  if (typeof value === "string") {
    if (value.length > limits.maxStringLength) {
      throw new Error("Input string exceeds maximum length");
    }
    return;
  }
  if (Array.isArray(value)) {
    const items: unknown[] = value;
    if (items.length > limits.maxArrayLength) {
      throw new Error("Input array exceeds maximum length");
    }
    for (const item of items) {
      assertBoundedInput(item, limits, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > limits.maxKeys) {
      throw new Error("Input object exceeds maximum key count");
    }
    for (const [key, item] of entries) {
      if (isPollutingKey(key)) {
        throw new Error("Prototype-polluting key rejected");
      }
      assertBoundedInput(item, limits, depth + 1);
    }
  }
}

/** A single-flight source of bearer tokens. */
export interface TokenSource {
  getToken(): Promise<string>;
  invalidate(): void;
}

/**
 * Wrap a refresh callback so concurrent callers share one in-flight refresh.
 * This closes the OAuth refresh race where N parallel requests each mint a
 * token and all but one are discarded (or leak).
 *
 * A generation counter makes `invalidate()` authoritative: a refresh that
 * started before the invalidation can never repopulate the cache, and the
 * next caller starts a brand new refresh instead of joining the stale one.
 */
export function createTokenSource(refresh: () => Promise<string>): TokenSource {
  let cached: string | undefined;
  let inflight: Promise<string> | undefined;
  let generation = 0;

  return {
    getToken: (): Promise<string> => {
      if (cached !== undefined) {
        return Promise.resolve(cached);
      }
      if (inflight !== undefined) {
        return inflight;
      }
      const started = generation;
      const pending = refresh().then(
        (token) => {
          if (typeof token !== "string" || token.length === 0) {
            if (started === generation) {
              inflight = undefined;
            }
            throw new Error("Token provider returned an empty token");
          }
          if (started === generation) {
            inflight = undefined;
            cached = token;
          }
          return token;
        },
        (error: unknown) => {
          if (started === generation) {
            inflight = undefined;
          }
          throw error;
        }
      );
      inflight = pending;
      return pending;
    },
    invalidate: (): void => {
      cached = undefined;
      inflight = undefined;
      generation += 1;
    },
  };
}
