/**
 * Defensive input guards shared by the URL builder, the hardened MCP entry
 * points and the hostile-input regression tests.
 *
 * Every helper either returns a sanitised value or throws an error whose
 * message never contains the offending secret.
 */

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted in JSON-like tool input. */
const MAX_DEPTH = 32;

/** ASCII control characters, including CR and LF used for header injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Dot segments, encoded separators and backslashes used for path traversal. */
const TRAVERSAL = /(?:^|[\\/])\.\.?(?:[\\/]|$)|%2e|%2f|%5c/i;

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]"],
  [
    /((?:token|secret|password|authorization|api[-_]?key)\s*[=:]\s*)["']?[^"'\s&,;]+/gi,
    "$1[redacted]",
  ],
];

/** Strips credentials and tokens from a message before it is thrown or logged. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/**
 * Walks `value` and refuses reserved keys (`__proto__`, `constructor`,
 * `prototype`) or nesting deeper than {@link MAX_DEPTH}.
 *
 * @throws Error when the payload could pollute a prototype or exhaust the stack.
 */
export function assertSafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Input exceeds the maximum supported nesting depth");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeKeys(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Refusing input with the reserved key "${key}"`);
    }
    assertSafeKeys(record[key], depth + 1);
  }
}

/**
 * Validates one path parameter value.
 *
 * @returns the value as a string.
 * @throws Error when the value contains control characters or traversal.
 */
export function assertSafePathSegment(value: unknown): string {
  const text = String(value);
  if (CONTROL_CHARS.test(text)) {
    throw new Error("Refusing a path parameter containing control characters");
  }
  if (TRAVERSAL.test(text)) {
    throw new Error("Refusing a path parameter containing a traversal sequence");
  }
  return text;
}

/**
 * Validates header names and values before they reach the transport.
 *
 * @throws Error when a name is not an RFC 7230 token or a value has CR/LF.
 */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) {
      throw new Error(`Refusing invalid header name "${redactSecrets(name)}"`);
    }
    if (CONTROL_CHARS.test(value)) {
      throw new Error(`Refusing header "${name}" containing control characters in its value`);
    }
  }
}

/**
 * Rejects payloads larger than `maxBytes` UTF-8 bytes.
 *
 * @throws Error when the payload is too large.
 */
export function assertWithinByteLimit(text: string, maxBytes: number, label = "payload"): void {
  if (text.length > maxBytes || new TextEncoder().encode(text).length > maxBytes) {
    throw new Error(`${label} exceeds the ${maxBytes} byte limit`);
  }
}

/** Coalesces concurrent work (for example an OAuth token refresh) into one call. */
export interface FlightGate<T> {
  readonly inFlight: boolean;
  run(task: () => Promise<T>): Promise<T>;
}

/**
 * Creates a single-flight gate: every caller that arrives while a task is
 * running shares its result, so a token refresh race cannot mint duplicates.
 */
export function createFlightGate<T>(): FlightGate<T> {
  let pending: Promise<T> | null = null;
  return {
    get inFlight(): boolean {
      return pending !== null;
    },
    run(task: () => Promise<T>): Promise<T> {
      if (pending !== null) {
        return pending;
      }
      const started = Promise.resolve().then(task);
      pending = started.finally(() => {
        pending = null;
      });
      return pending;
    },
  };
}
