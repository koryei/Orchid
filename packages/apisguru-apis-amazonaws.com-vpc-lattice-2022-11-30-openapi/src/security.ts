/**
 * Hardening primitives shared by the SDK client and the semantic MCP server.
 *
 * They defend against origin override (SSRF), path traversal, prototype
 * pollution, CRLF/header injection, oversized or deeply nested JSON payloads
 * and secret leakage through error messages.
 */

/** Keys that mutate an object prototype when assigned normally. */
export const UNSAFE_OBJECT_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Maximum nesting depth accepted for free-form JSON payloads. */
export const MAX_JSON_DEPTH = 8;

/** Maximum number of JSON values accepted for free-form payloads. */
export const MAX_JSON_NODES = 500;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** True when `value` contains a NUL, CR, LF or another control character. */
export function hasControlCharacters(value: string): boolean {
  return CONTROL_CHARACTERS.test(value);
}

/** True when assigning `key` to an object would mutate its prototype. */
export function isUnsafeObjectKey(key: string): boolean {
  return UNSAFE_OBJECT_KEYS.has(key);
}

/**
 * Throws unless `name` is a valid RFC 7230 header name and `value` is free of
 * CR/LF/NUL characters, which would otherwise allow header or request
 * splitting.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 64)}`);
  }
  if (hasControlCharacters(value)) {
    throw new Error(`Invalid header value for ${name.slice(0, 64)}`);
  }
}

/**
 * Throws when a path parameter is unsafe after repeated percent-decoding:
 * `..` segments, backslashes and control characters are rejected, so `../`,
 * `%2e%2e%2f` and double-encoded variants all fail.
 */
export function assertSafePathValue(key: string, raw: string): void {
  let decoded = raw;
  for (let round = 0; round < 4; round += 1) {
    if (hasControlCharacters(decoded) || decoded.includes("..") || decoded.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      return;
    }
    if (next === decoded) {
      return;
    }
    decoded = next;
  }
}

/**
 * Copies `source` into a fresh null-prototype-free plain object, dropping keys
 * that would pollute a prototype and using data descriptors so `__proto__`
 * can never reach the setter.
 */
export function safeCopy(source: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (isUnsafeObjectKey(key)) {
      continue;
    }
    Object.defineProperty(out, key, {
      value: source[key],
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return out;
}

/** Reads an own property of `source`, ignoring inherited values. */
export function ownValue(source: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined;
}

/**
 * Walks a JSON-like input iteratively and returns every hardening violation:
 * unsafe object keys, control characters in strings, excessive node counts
 * and excessive nesting. Iterative traversal keeps hostile deeply nested input
 * from overflowing the call stack, and the node/depth caps bound the work.
 */
export function inspectJsonInput(value: unknown): string[] {
  const issues: string[] = [];
  const seen = new Set<object>();
  const stack: Array<{ readonly value: unknown; readonly depth: number }> = [
    { value, depth: 0 },
  ];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (item.depth > MAX_JSON_DEPTH) {
      issues.push(`input is nested deeper than ${MAX_JSON_DEPTH} levels`);
      return issues;
    }
    if (nodes > MAX_JSON_NODES) {
      issues.push(`input has more than ${MAX_JSON_NODES} values`);
      return issues;
    }
    const current = item.value;
    if (typeof current === "string") {
      if (hasControlCharacters(current)) {
        issues.push("input contains a control character");
      }
      continue;
    }
    if (Array.isArray(current)) {
      for (const child of current) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
      continue;
    }
    if (typeof current === "object" && current !== null) {
      if (seen.has(current)) {
        continue;
      }
      seen.add(current);
      for (const [key, child] of Object.entries(current)) {
        if (isUnsafeObjectKey(key)) {
          issues.push(`input contains the unsafe key ${key}`);
        }
        stack.push({ value: child, depth: item.depth + 1 });
      }
    }
  }
  return issues;
}

/** Throws when {@link inspectJsonInput} finds a hardening violation. */
export function assertSafeJsonInput(value: unknown): void {
  const issues = inspectJsonInput(value);
  if (issues.length > 0) {
    throw new Error(`Unsafe MCP input: ${issues[0]}`);
  }
}

/** Query/header fragments that must never reach an error message or log. */
const SENSITIVE_FRAGMENT =
  /((?:x-amz-(?:credential|signature|security-token)|authorization|access[-_]?token|refresh[-_]?token|id[-_]?token|token|password|secret|api[-_]?key)["']?\s*[=:]\s*["']?)[^&\s"',;}]+/gi;

/**
 * Removes credentials from free-form text (error messages, URLs, logs) before
 * it is surfaced to a caller.
 */
export function redactSecrets(text: string): string {
  return text.replace(SENSITIVE_FRAGMENT, "$1[redacted]");
}

/** Wraps any thrown value in an Error whose message carries no secrets. */
export function toSafeError(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  return new Error(redactSecrets(message), { cause: error });
}

/**
 * Collapses concurrent invocations into one in-flight promise, so a shared
 * OAuth/token refresh can never race: every caller awaits the same result and
 * a failed refresh is retried by the next caller only.
 */
export function singleFlight<T>(fn: () => Promise<T>): () => Promise<T> {
  let pending: Promise<T> | null = null;
  return (): Promise<T> => {
    if (pending === null) {
      const started = Promise.resolve().then(fn);
      pending = started.finally(() => {
        pending = null;
      });
    }
    return pending;
  };
}
