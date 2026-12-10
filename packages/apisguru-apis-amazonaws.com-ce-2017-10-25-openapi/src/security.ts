/**
 * Fail-closed input hardening shared by the SDK, the MCP server and the
 * red-team regression suite.
 *
 * Every rejection message names the offending field, never its value, so
 * credentials cannot leak into error messages or logs.
 */

/** Raised when input could escape the request sandbox or exhaust resources. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const MAX_HEADER_VALUE_LENGTH = 8192;
const MAX_COPY_DEPTH = 32;

/** True for keys that could pollute an object prototype when copied. */
export function isBlockedKey(key: string): boolean {
  return BLOCKED_KEYS.has(key);
}

/** True when `text` contains CR, LF, NUL or another control character. */
export function hasControlChars(text: string): boolean {
  return CONTROL_CHARS.test(text);
}

/**
 * Validates a header map before it reaches `fetch`.
 *
 * @throws UnsafeInputError when a name is not an RFC 7230 token or a value
 * contains CR/LF (header injection) or is oversized.
 */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) {
      throw new UnsafeInputError("Refusing to send a header with an invalid name");
    }
    if (typeof value !== "string" || CONTROL_CHARS.test(value)) {
      throw new UnsafeInputError(`Refusing to send header "${name}" with control characters`);
    }
    if (value.length > MAX_HEADER_VALUE_LENGTH) {
      throw new UnsafeInputError(`Refusing to send header "${name}" because it is too long`);
    }
    out[name] = value;
  }
  return out;
}

const REDACTIONS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(?:AKIA|ASIA)[0-9A-Z]{16}/g, "[REDACTED]"],
  [/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [REDACTED]"],
  [/([Xx]-[Aa]mz-[Ss]ecurity-[Tt]oken["']?\s*[:=]\s*["']?)[^"'\s,&}]+/g, "$1[REDACTED]"],
  [/(aws_session_token=)[^&\s]+/gi, "$1[REDACTED]"],
  [/((?:access|session|secret|id)[_-]?token["']?\s*[:=]\s*["']?)[^"'\s,&}]+/gi, "$1[REDACTED]"],
];

/** Replaces credential-shaped substrings with `[REDACTED]`. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of REDACTIONS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Returns a deep copy of `value` with prototype-polluting keys removed.
 * Recursion is bounded to {@link MAX_COPY_DEPTH} levels.
 */
export function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > MAX_COPY_DEPTH) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(record)) {
      if (isBlockedKey(key)) {
        continue;
      }
      out[key] = stripUnsafeKeys(record[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Handle returned by {@link singleFlight}. */
export interface SingleFlight<T> {
  /** Returns the cached value, joining an in-flight call when one exists. */
  run(): Promise<T>;
  /** Drops the cached value so the next call starts a new invocation. */
  invalidate(): void;
}

/**
 * Collapses concurrent calls into one in-flight invocation and caches its
 * result until {@link SingleFlight.invalidate} is called. Used to serialize
 * OAuth token refreshes so a burst of requests performs exactly one refresh.
 */
export function singleFlight<T>(task: () => Promise<T>): SingleFlight<T> {
  let inflight: Promise<T> | null = null;
  let settled: { value: T } | null = null;
  return {
    run(): Promise<T> {
      if (settled !== null) {
        return Promise.resolve(settled.value);
      }
      if (inflight !== null) {
        return inflight;
      }
      const started: Promise<T> = task().then(
        (value) => {
          inflight = null;
          settled = { value };
          return value;
        },
        (error: unknown) => {
          inflight = null;
          throw error;
        }
      );
      inflight = started;
      return started;
    },
    invalidate(): void {
      settled = null;
      inflight = null;
    },
  };
}
