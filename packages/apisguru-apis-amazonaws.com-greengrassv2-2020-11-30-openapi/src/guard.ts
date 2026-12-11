/**
 * Hard safety limits and sanitisation shared by the SDK client and the MCP
 * server.
 *
 * Everything here is defensive: untrusted input is measured (depth, node
 * count, string length), prototype-mutating keys are refused, header values
 * are checked for CRLF injection and secrets are scrubbed from error payloads.
 */

/** Maximum nesting depth accepted for one request body or MCP tool input. */
export const MAX_DEPTH = 32;
/** Maximum number of values accepted for one request body or MCP tool input. */
export const MAX_NODES = 20_000;
/** Maximum length of a single string accepted from untrusted input. */
export const MAX_STRING_LENGTH = 1_048_576;

/** Keys that can rewrite a JavaScript prototype when merged. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Error raised when untrusted input crosses a hard safety limit. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const SECRET_KEY = /(authorization|token|secret|password|credential|api[-_]?key|cookie)/i;
const REDACTED = "[redacted]";

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const HEADER_VALUE_FORBIDDEN = /[\r\n\u0000]/;

/**
 * Throws when `key` could rewrite a prototype, or is a nested `prototype`
 * member of a `constructor` object.
 */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new UnsafeInputError(`Refusing the forbidden key "${key}"`);
  }
}

/**
 * Walks `input` without recursion and throws on excess depth, excess node
 * count, oversized strings or prototype-mutating keys. Already visited
 * objects are skipped, so shared references cannot loop forever.
 */
export function assertSafeInput(input: unknown, label = "input"): void {
  const stack: Array<{ value: unknown; depth: number }> = [{ value: input, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new UnsafeInputError(`${label} exceeds the maximum node count`);
    }
    if (frame.depth > MAX_DEPTH) {
      throw new UnsafeInputError(`${label} is nested too deeply`);
    }
    const value = frame.value;
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        throw new UnsafeInputError(`${label} contains an oversized string`);
      }
      continue;
    }
    if (value === null || typeof value !== "object") {
      continue;
    }
    if (seen.has(value)) {
      continue;
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: frame.depth + 1 });
      }
      continue;
    }
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      assertSafeKey(key);
      stack.push({ value: record[key], depth: frame.depth + 1 });
    }
  }
}

/** Returns a deep copy of `value` with secret-bearing members replaced. */
export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSecrets(item));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = SECRET_KEY.test(key) ? REDACTED : redactSecrets(entry);
  }
  return out;
}

/**
 * Validates HTTP header names and values, refusing CRLF/NUL injection.
 *
 * Error messages never echo the header value, so a token smuggled into a
 * header can never end up in a log line.
 */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) {
      throw new UnsafeInputError("Refusing an HTTP header with an invalid name");
    }
    if (HEADER_VALUE_FORBIDDEN.test(value)) {
      throw new UnsafeInputError(`Refusing CRLF injection in the header "${name}"`);
    }
  }
}
