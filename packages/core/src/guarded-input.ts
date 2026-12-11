/**
 * Hostile-input hardening shared by every generated SDK transport and MCP
 * server.
 *
 * Everything here treats its argument as untrusted: object graphs are bounded
 * before they reach `JSON.stringify` or a Zod schema, header values are checked
 * for CRLF smuggling, and secrets are scrubbed from anything that can end up in
 * an error message or a log line.
 */

/** Maximum nesting depth accepted for one inbound value. */
export const MAX_INPUT_DEPTH = 32;
/** Maximum number of nodes accepted for one inbound value. */
export const MAX_INPUT_NODES = 20_000;
/** Maximum length of a single inbound string. */
export const MAX_INPUT_STRING = 1_000_000;

/** Keys that can rewrite an object prototype when merged or spread. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Raised when untrusted input violates a safety limit. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Limits accepted by {@link assertBoundedValue}. */
export interface BoundOptions {
  maxDepth?: number;
  maxNodes?: number;
  maxString?: number;
}

interface Frame {
  readonly value: unknown;
  readonly depth: number;
}

/**
 * Iteratively walks `value` and rejects dangerous keys, excessive nesting,
 * oversized strings and runaway node counts.
 *
 * The walk is iterative so a hostile deeply nested payload cannot exhaust the
 * call stack before it is rejected.
 *
 * @throws UnsafeInputError when a limit is exceeded.
 */
export function assertBoundedValue(value: unknown, options: BoundOptions = {}): void {
  const maxDepth = options.maxDepth ?? MAX_INPUT_DEPTH;
  const maxNodes = options.maxNodes ?? MAX_INPUT_NODES;
  const maxString = options.maxString ?? MAX_INPUT_STRING;
  const stack: Frame[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop() as Frame;
    const current = frame.value;
    nodes += 1;
    if (nodes > maxNodes) {
      throw new UnsafeInputError("Input exceeds the maximum node count");
    }
    if (frame.depth > maxDepth) {
      throw new UnsafeInputError("Input exceeds the maximum nesting depth");
    }
    if (typeof current === "string") {
      if (current.length > maxString) {
        throw new UnsafeInputError("Input string exceeds the maximum length");
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: frame.depth + 1 });
      }
      continue;
    }
    for (const [key, child] of Object.entries(current as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new UnsafeInputError(`Forbidden object key: ${key}`);
      }
      stack.push({ value: child, depth: frame.depth + 1 });
    }
  }
}

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

function displayable(text: string): string {
  return text.replace(/[^\x20-\x7e]/g, "?");
}

/**
 * Rejects header names that are not RFC 7230 tokens and header values carrying
 * CR, LF or NUL, which would split the request or smuggle a second header.
 *
 * @throws UnsafeInputError for a hostile header.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new UnsafeInputError(`Unsafe header name: ${displayable(name)}`);
  }
  if (/[\r\n\0]/.test(value)) {
    throw new UnsafeInputError(`Unsafe header value for ${displayable(name)}`);
  }
}

/** Patterns that look like credentials regardless of the surrounding text. */
const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/g,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g,
];

/** Object keys whose values must never be logged. */
const SECRET_KEY =
  /(authorization|security.?token|secret|password|credential|access.?token|refresh.?token|session.?token)/i;

/** Scrubs credential-shaped substrings from free-form text. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out;
}

/**
 * Returns a copy of a parsed response body with credential-shaped keys and
 * values removed, safe to attach to an error.
 */
export function redactBody(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactBody(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = SECRET_KEY.test(key) ? "[REDACTED]" : redactBody(child, depth + 1);
    }
    return out;
  }
  return value;
}

/** Single-flight credential refresher. */
export interface TokenRefresher {
  /** Resolves the current token, coalescing concurrent refreshes. */
  get(): Promise<string>;
  /** Drops the cached token so the next call refreshes. */
  invalidate(): void;
  /** Number of refresh attempts started so far. */
  refreshCount(): number;
}

/**
 * Coalesces concurrent token refreshes into one in-flight attempt.
 *
 * Without this lock, N parallel requests each start a refresh and the last
 * writer wins, which can leave one request using an already revoked token.
 * Refresh failures never expose the token or the provider error message.
 */
export function createTokenRefresher(refresh: () => Promise<string>): TokenRefresher {
  let token: string | null = null;
  let pending: Promise<string> | null = null;
  let refreshes = 0;

  const start = (): Promise<string> => {
    refreshes += 1;
    const attempt: Promise<string> = refresh().then(
      (value) => {
        if (pending === attempt) {
          pending = null;
          token = value;
        }
        return value;
      },
      () => {
        if (pending === attempt) {
          pending = null;
          token = null;
        }
        throw new Error("Token refresh failed");
      }
    );
    pending = attempt;
    return attempt;
  };

  return {
    get: (): Promise<string> => {
      if (token !== null) {
        return Promise.resolve(token);
      }
      return pending ?? start();
    },
    invalidate: (): void => {
      token = null;
    },
    refreshCount: (): number => refreshes,
  };
}
