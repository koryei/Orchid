/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * They defend the transport against hostile input: header (CRLF) injection,
 * encoded path traversal, prototype-pollution keys, unbounded structural
 * depth (denial of service), concurrent refresh races and secret leakage into
 * error messages.
 */

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Control characters that enable CRLF / obs-fold header injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
/** Percent-encoded dot, slash or backslash used to smuggle traversal. */
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c)/i;
/** Keys that can mutate an object prototype when merged. */
const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum structural depth accepted for request bodies and tool inputs. */
export const MAX_INPUT_DEPTH = 64;

/**
 * Validates one header pair.
 *
 * The error never echoes the value, so a credential can not leak through it.
 *
 * @throws Error when the name is not a token or the value contains CR/LF.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Unsafe header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
}

/** Validates every header of `headers`. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Rejects percent-encoded traversal sequences in a path parameter.
 *
 * @throws Error when the value hides `..`, `/` or `\` behind percent encoding.
 */
export function assertSafePathParam(value: string): void {
  if (ENCODED_TRAVERSAL.test(value)) {
    throw new Error("Unsafe path parameter");
  }
}

/**
 * Walks `value` and refuses prototype-polluting keys, objects whose prototype
 * was mutated, or excessive nesting.
 *
 * The depth cap bounds the work done for hostile payloads, so a deeply nested
 * document is rejected before `JSON.stringify` can exhaust the stack.
 *
 * @throws Error when a blocked key, a foreign prototype or the depth limit is
 *   hit.
 */
export function assertSafeInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input exceeds maximum depth");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeInput(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error("Unsafe object prototype in input");
  }
  for (const [key, child] of Object.entries(value)) {
    if (BLOCKED_KEYS.has(key)) {
      throw new Error(`Unsafe key in input: ${key}`);
    }
    assertSafeInput(child, depth + 1);
  }
}

/**
 * Replaces every occurrence of a secret in `message` with `[REDACTED]`.
 *
 * Values shorter than 8 characters are ignored so common words are never
 * mangled.
 */
export function redactSecrets(message: string, secrets: readonly string[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 8) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Source of a bearer-style credential with a single-flight refresh. */
export interface TokenSource {
  /** Returns a valid token, refreshing at most once for concurrent callers. */
  getToken(): Promise<string>;
  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void;
}

/**
 * Wraps `refresh` in a mutex so concurrent callers share one in-flight
 * refresh instead of racing (which would burn refresh credentials or hand out
 * a stale token). A failed refresh is not cached, so the next call retries.
 */
export function createTokenSource(refresh: () => Promise<string>): TokenSource {
  let cached: string | null = null;
  let inFlight: Promise<string> | null = null;
  return {
    getToken(): Promise<string> {
      if (cached !== null) {
        return Promise.resolve(cached);
      }
      if (inFlight !== null) {
        return inFlight;
      }
      const attempt = refresh()
        .then((token) => {
          cached = token;
          inFlight = null;
          return token;
        })
        .catch((error: unknown) => {
          inFlight = null;
          throw error;
        });
      inFlight = attempt;
      return attempt;
    },
    invalidate(): void {
      cached = null;
    },
  };
}
