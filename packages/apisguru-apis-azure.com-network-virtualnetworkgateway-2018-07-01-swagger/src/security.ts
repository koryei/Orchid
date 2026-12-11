/**
 * Hardening primitives shared by the SDK client and the semantic MCP server.
 *
 * Every helper here is intentionally dependency-free and side-effect free so it
 * can be tree-shaken into the zero-dependency SDK bundle.
 */

/** Object keys that would poison a prototype chain if copied verbatim. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a JSON payload or an MCP tool input. */
export const MAX_DEPTH = 32;

/** Maximum length of one string value. */
export const MAX_STRING = 8_192;

/** Maximum number of characters summed over one payload. */
export const MAX_TOTAL_CHARS = 200_000;

/** Maximum number of values visited in one payload. */
export const MAX_NODES = 20_000;

/** Maximum length accepted for a single path parameter. */
export const MAX_PATH_PARAM = 1_024;

/** `true` when `key` would mutate a prototype chain when assigned. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Rejects a header name that is not an RFC 7230 token. */
export function assertHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  return name;
}

/** Rejects CRLF / NUL sequences that would split a header or a query value. */
export function assertNoControlChars(value: string, label: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
  return value;
}

const DOT_SEGMENT = /(^|[\\/])\.\.?([\\/]|$)/;
const DOT_DOT_SEPARATOR = /\.\.[\\/]/;

/**
 * Rejects a path parameter that tries to escape its segment.
 *
 * The value is inspected over several `decodeURIComponent` rounds so that
 * `..`, `%2e%2e`, `..%2f` and double-encoded `%252e%252e` are all refused before
 * the value is encoded into the request path. A plain name that merely contains
 * a slash is still accepted, and the work is linear in the length of the value.
 */
export function assertNoTraversal(value: string, label: string): string {
  if (value.length > MAX_PATH_PARAM) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  let current = value;
  for (let round = 0; round < 4; round += 1) {
    if (DOT_SEGMENT.test(current) || DOT_DOT_SEPARATOR.test(current)) {
      throw new Error(`Path traversal detected in ${label}`);
    }
    let next = current;
    try {
      next = decodeURIComponent(current);
    } catch {
      return value;
    }
    if (next === current) {
      return value;
    }
    current = next;
  }
  if (DOT_SEGMENT.test(current) || DOT_DOT_SEPARATOR.test(current)) {
    throw new Error(`Path traversal detected in ${label}`);
  }
  return value;
}

/**
 * Deep-copies a JSON payload while dropping prototype-poisoning keys and
 * refusing cyclic, oversized or deeply nested input.
 */
export function sanitizeJson(
  value: unknown,
  depth = 0,
  budget: { chars: number } = { chars: 0 },
  seen: WeakSet<object> = new WeakSet<object>()
): unknown {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof value === "string") {
    budget.chars += value.length;
    if (budget.chars > MAX_TOTAL_CHARS) {
      throw new Error("Payload too large");
    }
    return value;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const container = value as object;
  if (seen.has(container)) {
    throw new Error("Cyclic payload");
  }
  seen.add(container);
  try {
    if (Array.isArray(container)) {
      return container.map((item: unknown) => sanitizeJson(item, depth + 1, budget, seen));
    }
    const source = container as Record<string, unknown>;
    const target: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (isUnsafeKey(key)) {
        continue;
      }
      target[key] = sanitizeJson(source[key], depth + 1, budget, seen);
    }
    return target;
  } finally {
    seen.delete(container);
  }
}

/** Validates a resolved request URL against the configured origin (SSRF guard). */
export function assertSameOrigin(base: string, url: URL): URL {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Credentials in URL are not allowed");
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return url;
}

/** Removes a secret from a message before it reaches an error or a log. */
export function redact(value: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return value;
  }
  return value.split(secret).join("[REDACTED]");
}

/**
 * Bounds an untrusted MCP tool input before a Zod schema walks it.
 *
 * Returns a human readable reason when the input is hostile, `null` otherwise.
 */
export function checkBoundedInput(value: unknown): string | null {
  const state = { nodes: 0, chars: 0 };
  const walk = (node: unknown, depth: number): string | null => {
    state.nodes += 1;
    if (state.nodes > MAX_NODES) {
      return "input has too many values";
    }
    if (depth > MAX_DEPTH) {
      return "input is nested too deeply";
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        return "a string value is too long";
      }
      state.chars += node.length;
      if (state.chars > MAX_TOTAL_CHARS) {
        return "input is too large";
      }
      return null;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        const reason = walk(item, depth + 1);
        if (reason !== null) {
          return reason;
        }
      }
      return null;
    }
    if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node as Record<string, unknown>)) {
        if (isUnsafeKey(key)) {
          return `forbidden key: ${key}`;
        }
        const reason = walk((node as Record<string, unknown>)[key], depth + 1);
        if (reason !== null) {
          return reason;
        }
      }
    }
    return null;
  };
  return walk(value, 0);
}
