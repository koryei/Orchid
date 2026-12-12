/**
 * Hardening helpers shared by the SDK transport and the MCP server.
 *
 * Everything here is dependency free and uses only plain JavaScript
 * built-ins, so the SDK bundle stays zero-dependency and small.
 */

/** Maximum object nesting accepted in a request body or tool input. */
export const MAX_PAYLOAD_DEPTH = 24;
/** Maximum number of object keys accepted in one payload. */
export const MAX_PAYLOAD_KEYS = 1500;
/** Maximum length accepted for one string value. */
export const MAX_PAYLOAD_STRING = 100_000;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "x-amz-target",
]);

/** Error raised when an input would escape the sandbox of the SDK. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Returns true when `value` contains a control character (CRLF, NUL, ...). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/** Rejects the prototype-polluting keys `__proto__`, `constructor` and `prototype`. */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new SecurityError(`Refusing unsafe object key: ${key}`);
  }
}

/**
 * Walks `value` once, refusing pollution keys, non-plain objects and payloads
 * that are oversized or nested too deeply (denial of service guard).
 */
export function assertSafePayload(value: unknown): void {
  const budget = { keys: 0 };

  function visit(item: unknown, depth: number): void {
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new SecurityError("Refusing payload nested too deeply");
    }
    if (item === null || item === undefined) {
      return;
    }
    const kind = typeof item;
    if (kind === "string") {
      if ((item as string).length > MAX_PAYLOAD_STRING) {
        throw new SecurityError("Refusing oversized string value");
      }
      return;
    }
    if (kind === "number" || kind === "boolean" || kind === "bigint") {
      return;
    }
    if (kind !== "object") {
      throw new SecurityError(`Refusing unsupported payload value of type ${kind}`);
    }
    if (Array.isArray(item)) {
      for (const element of item) {
        visit(element, depth + 1);
      }
      return;
    }
    const proto = Object.getPrototypeOf(item);
    if (proto !== Object.prototype && proto !== null) {
      throw new SecurityError("Refusing non-plain object payload");
    }
    for (const [key, child] of Object.entries(item as Record<string, unknown>)) {
      budget.keys += 1;
      if (budget.keys > MAX_PAYLOAD_KEYS) {
        throw new SecurityError("Refusing payload with too many keys");
      }
      assertSafeKey(key);
      visit(child, depth + 1);
    }
  }

  visit(value, 0);
}

/**
 * Validates caller supplied headers and returns them as entries.
 *
 * Rejects invalid header names, reserved headers (host, content-length,
 * transfer-encoding, connection and x-amz-target) and CRLF injection.
 */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(headers ?? {})) {
    if (!HEADER_NAME.test(name)) {
      throw new SecurityError(`Refusing invalid header name: ${name}`);
    }
    if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
      throw new SecurityError(`Refusing to override reserved header: ${name}`);
    }
    if (hasControlChars(value)) {
      throw new SecurityError(`Refusing header value with control characters: ${name}`);
    }
    entries.push([name, value]);
  }
  return entries;
}

/** Replaces every known secret (and AWS-style key or bearer token) in `text`. */
export function redactSecrets(text: string, secrets: ReadonlyArray<string | undefined>): string {
  let out = text;
  for (const secret of secrets) {
    if (secret === undefined || secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[redacted]");
  }
  return out
    .replace(/AKIA[0-9A-Z]{16}/g, "[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/g, "Bearer [redacted]");
}

/** Extracts a printable message from an unknown thrown value. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "Unknown error";
}

/**
 * Deduplicates concurrent asynchronous work: while one task is in flight every
 * caller receives the same promise, so a token refresh can never race.
 */
export class SingleFlight<T> {
  private inFlight: Promise<T> | null = null;

  /** Number of tasks actually started; useful for assertions and telemetry. */
  get started(): number {
    return this.starts;
  }

  private starts = 0;

  run(task: () => Promise<T>): Promise<T> {
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    this.starts += 1;
    const started: Promise<T> = Promise.resolve()
      .then(task)
      .finally(() => {
        this.inFlight = null;
      });
    this.inFlight = started;
    return started;
  }
}
