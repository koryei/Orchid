/**
 * Hostile-input guards shared by the SDK transport and the MCP server.
 *
 * These helpers refuse the shapes used by red-team attacks: header injection,
 * prototype pollution, unbounded JSON payloads and secret leakage in errors.
 */

/** Maximum nesting depth accepted for a free-form JSON payload. */
export const MAX_JSON_DEPTH = 8;
/** Maximum number of values accepted in one JSON payload. */
export const MAX_JSON_NODES = 20_000;
/** Maximum length of a single string in a JSON payload. */
export const MAX_JSON_STRING = 8_000_000;
/** Maximum length of one header value. */
export const MAX_HEADER_VALUE = 8_192;
/** Maximum length of one query parameter value. */
export const MAX_QUERY_VALUE = 4_096;

const CONTROL_CHARS = /[\u0000-\u001f\u007f\u2028\u2029]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** True when `value` contains a control character (CR, LF, NUL and friends). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/**
 * Refuses object keys that can rewrite a prototype when copied into a plain
 * object (`__proto__`, `constructor`, `prototype`).
 */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Refusing unsafe object key: ${key}`);
  }
}

/**
 * Validates one header pair against RFC 7230 token/value rules.
 *
 * @throws Error when the name is not a token or the value has control chars.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Refusing unsafe header name: ${name.slice(0, 64)}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Refusing unsafe header value for ${name}`);
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error(`Refusing oversized header value for ${name}`);
  }
}

/** Validates every pair of a header map, returning safe entries. */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeKey(name);
    assertSafeHeader(name, value);
    entries.push([name, value]);
  }
  return entries;
}

/** Validates one query parameter value, refusing control characters and huge strings. */
export function assertSafeQueryValue(name: string, value: string): void {
  if (hasControlChars(value)) {
    throw new Error(`Refusing control characters in query parameter ${name}`);
  }
  if (value.length > MAX_QUERY_VALUE) {
    throw new Error(`Refusing oversized query parameter ${name}`);
  }
}

/**
 * Walks `value` iteratively and refuses unsafe keys, excessive depth,
 * excessive node counts, oversized strings and non-JSON values.
 *
 * @throws Error describing the first limit that was exceeded.
 */
export function assertSafeJson(value: unknown, label = "payload"): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error(`${label} exceeds ${MAX_JSON_NODES} values`);
    }
    if (entry.depth > MAX_JSON_DEPTH) {
      throw new Error(`${label} exceeds depth ${MAX_JSON_DEPTH}`);
    }
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > MAX_JSON_STRING) {
        throw new Error(`${label} contains an oversized string`);
      }
      continue;
    }
    if (node === null || node === undefined) {
      continue;
    }
    if (typeof node === "number" || typeof node === "boolean") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        assertSafeKey(key);
        if (key.length > 128) {
          throw new Error(`${label} contains an oversized key`);
        }
        stack.push({ node: record[key], depth: entry.depth + 1 });
      }
      continue;
    }
    throw new Error(`${label} contains a non-JSON value`);
  }
}

/** Removes every occurrence of the given secrets from a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret === undefined || secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

/**
 * Coalesces concurrent callers of an async task into one in-flight promise,
 * so a burst of 401 responses triggers exactly one credential refresh.
 */
export class SingleFlight<T> {
  private current: Promise<T> | null = null;

  /** Runs `task` once; concurrent callers share the same promise. */
  run(task: () => Promise<T>): Promise<T> {
    const inFlight = this.current;
    if (inFlight !== null) {
      return inFlight;
    }
    const next = task().finally(() => {
      this.current = null;
    });
    this.current = next;
    return next;
  }
}
