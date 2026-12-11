/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper is defensive: it either refuses hostile input with a short,
 * secret-free error or returns a neutralised copy of the value. Nothing here
 * ever echoes an auth token back to the caller.
 */

/** C0 controls, DEL and the Unicode line separators used for header splitting. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f\u2028\u2029]/;
/** Percent-encoded separators and dot segments that a URL parser would decode. */
const ENCODED_SEPARATOR = /%(?:2e|2f|5c)/i;
/** A `.` or `..` path segment, with either separator style. */
const DOT_SEGMENT = /(?:^|[\\/])\.\.?(?:[\\/]|$)/;
/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Keys that can mutate an object prototype when merged. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const MAX_INPUT_DEPTH = 24;
const MAX_INPUT_NODES = 20_000;

/** Whether `key` is a prototype-polluting property name. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Refuses a path parameter value that could escape its single path segment:
 * dot segments, encoded slashes/dots, backslashes and control characters.
 */
export function assertSafePathValue(key: string, value: string): void {
  if (
    value.length === 0 ||
    DOT_SEGMENT.test(value) ||
    ENCODED_SEPARATOR.test(value) ||
    CONTROL_CHARS.test(value) ||
    value.includes("\\")
  ) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
}

/** Refuses header names outside the RFC 7230 token set and CRLF-injected values. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe header: ${name}`);
  }
}

/** Validates every entry of a header map before it reaches `Headers`. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Deep-copies a JSON payload while dropping `__proto__`, `constructor` and
 * `prototype` keys, so a parsed body can never pollute an object prototype.
 */
export function sanitizeJson<T>(value: T, depth = 0): T {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    const items = value.map((item: unknown) => sanitizeJson(item, depth + 1));
    return items as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(source)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      clean[key] = sanitizeJson(child, depth + 1);
    }
    return clean as unknown as T;
  }
  return value;
}

/**
 * Bounds the shape of untrusted MCP input before Zod ever walks it: a nesting
 * bomb or a multi-megabyte payload is refused in linear time.
 */
export function assertSafeInput(
  value: unknown,
  maxDepth = MAX_INPUT_DEPTH,
  maxNodes = MAX_INPUT_NODES
): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Input payload too large");
    }
    if (depth > maxDepth) {
      throw new Error("Input nesting too deep");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const child of Object.values(node as Record<string, unknown>)) {
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
}

/** Removes every known secret from a message before it is thrown or logged. */
export function redactSecrets(message: string, secrets: ReadonlyArray<string | undefined>): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/**
 * Single-flight token cache: concurrent callers share one refresh instead of
 * racing several refreshes that could invalidate each other's tokens.
 *
 * A refresh that was started before {@link TokenRefresher.invalidate} is
 * treated as stale: its result is handed to the callers that were already
 * waiting on it, but it is never cached, so a token that the server already
 * revoked cannot be resurrected by a slow in-flight response.
 */
export class TokenRefresher {
  private readonly refresh: () => Promise<string>;
  private pending: Promise<string> | null = null;
  private token: string | null = null;
  private generation = 0;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** The cached token, if a refresh has already succeeded. */
  get current(): string | null {
    return this.token;
  }

  /** Returns a token, refreshing at most once for all concurrent callers. */
  async get(): Promise<string> {
    if (this.token !== null) {
      return this.token;
    }
    if (this.pending === null) {
      const generation = this.generation;
      this.pending = this.refresh()
        .then((token) => {
          if (generation === this.generation) {
            this.token = token;
          }
          return token;
        })
        .finally(() => {
          if (generation === this.generation) {
            this.pending = null;
          }
        });
    }
    return this.pending;
  }

  /** Drops the cached token so the next call refreshes again. */
  invalidate(): void {
    this.generation += 1;
    this.token = null;
    this.pending = null;
  }
}
