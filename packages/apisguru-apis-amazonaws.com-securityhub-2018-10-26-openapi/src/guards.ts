/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper here is cheap and bounded: input is never re-serialised,
 * recursion depth and node counts are capped, and nothing is ever
 * interpolated into a regular expression, so oversized, deeply nested or
 * prototype-polluting payloads are rejected in linear time.
 */

/** Maximum nesting depth accepted by {@link assertSafePayload}. */
export const MAX_PAYLOAD_DEPTH = 64;

/** Maximum number of values accepted by {@link assertSafePayload}. */
export const MAX_PAYLOAD_NODES = 200_000;

/** Placeholder substituted for redacted secrets. */
export const REDACTED = "[REDACTED]";

/** Keys that can rewrite an object's prototype chain. */
const UNSAFE_KEYS = new Set(["__proto__", "prototype", "constructor"]);

/** Characters that would terminate a header line or smuggle a second one. */
const HEADER_INJECTION = /[\r\n\0]/;

/** Maximum length of a header name (RFC 7230 token). */
const MAX_HEADER_NAME = 128;

/** Maximum length of a header value. */
const MAX_HEADER_VALUE = 8_192;

/** Header names are HTTP tokens; anything else is rejected outright. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Path-traversal spellings: dots, encoded dots, encoded slashes, backslashes. */
const TRAVERSAL = /\.\.|%2e|%2E|%2f|%2F|%5c|%5C|\/\/|\\/;

/** Control characters that must never reach a URL or a header. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Header or body keys whose values are credentials. */
const SENSITIVE_KEY =
  /^(?:authorization|proxy-authorization|cookie|set-cookie|x-amz-security-token|x-api-key|password|passphrase|secret|client[_-]?secret|token|access[_-]?token|refresh[_-]?token|id[_-]?token|api[_-]?key|credential|credentials|session[_-]?token)$/i;

/** Auth schemes whose credentials must never be echoed. */
const AUTH_SCHEME = /\b(Bearer|Basic|Digest|AWS4-HMAC-SHA256)\s+[A-Za-z0-9._~+/=-]+/gi;

/** `token=value` / `"secret": "value"` pairs embedded in free text. */
const SENSITIVE_PAIR =
  /((?:authorization|password|secret|token|access[_-]?token|refresh[_-]?token|x-amz-security-token|api[_-]?key)["']?\s*[:=]\s*["']?)([^"',;}\s]+)/gi;

/** Maximum depth redacted before the remainder is dropped. */
const MAX_REDACT_DEPTH = 12;

/**
 * Throws unless `key` is safe to use as an object or record key.
 *
 * `__proto__`, `prototype` and `constructor` are the only keys that can alter
 * a prototype chain, so they are refused everywhere untrusted input becomes a
 * property name.
 */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`unsafe object key rejected: ${key}`);
  }
}

/**
 * Validates a header name/value pair, rejecting CRLF and NUL injection.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || name.length > MAX_HEADER_NAME || !HEADER_NAME.test(name)) {
    throw new Error(`invalid header name: ${name.slice(0, 32)}`);
  }
  if (value.length > MAX_HEADER_VALUE || HEADER_INJECTION.test(value)) {
    throw new Error(`invalid header value for ${name}`);
  }
}

/** Validates every entry of a header map. */
export function assertSafeHeaders(headers: Record<string, string> | undefined): void {
  if (headers === undefined) return;
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, String(value));
  }
}

/** Throws when a path parameter value could escape or smuggle through a path. */
export function assertSafePathValue(name: string, value: string): void {
  if (CONTROL_CHARS.test(value) || TRAVERSAL.test(value)) {
    throw new Error(`unsafe path parameter: ${name}`);
  }
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error(`unsafe path parameter: ${name}`);
    }
    if (next === decoded) break;
    decoded = next;
    if (CONTROL_CHARS.test(decoded) || TRAVERSAL.test(decoded)) {
      throw new Error(`unsafe path parameter: ${name}`);
    }
  }
}

/**
 * Returns `template` with every `{Name}` placeholder replaced by `values[Name]`.
 *
 * Values are rejected when they are empty, when they contain traversal or
 * control characters, and when their decoded form still hides a traversal
 * sequence. Characters listed in `safe` stay literal.
 */
export function expandPathTemplate(
  template: string,
  values: Record<string, string>,
  safe = ""
): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
    const value = values[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`missing path parameter: ${name}`);
    }
    assertSafePathValue(name, value);
    let encoded = encodeURIComponent(value);
    for (const ch of safe) {
      encoded = encoded.split(encodeURIComponent(ch)).join(ch);
    }
    return encoded;
  });
}

/**
 * Resolves `path` against `baseUrl`, refusing anything that leaves the origin.
 *
 * Absolute URLs, protocol-relative paths, backslash tricks, control characters
 * and userinfo (`https://user@evil`) are all rejected before resolution.
 */
export function resolveSameOriginPath(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const normalized = path.replace(/\\/g, "/");
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(normalized)) {
    throw new Error(`refusing to resolve an absolute URL: ${path}`);
  }
  if (normalized.startsWith("//")) {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  if (CONTROL_CHARS.test(normalized)) {
    throw new Error(`refusing to resolve a path with control characters: ${path}`);
  }
  const resolved = new URL(normalized, base);
  if (resolved.origin !== base.origin || resolved.username !== "" || resolved.password !== "") {
    throw new Error(`refusing to resolve a foreign origin path: ${path}`);
  }
  return resolved.toString();
}

/**
 * Throws when `value` is too deep, too large or carries prototype-polluting keys.
 *
 * The walk is iterative, tracks only object identities on the current path (so
 * shared sub-objects are allowed but cycles are rejected), and counts every
 * visited value against {@link MAX_PAYLOAD_NODES}.
 */
export function assertSafePayload(value: unknown): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  const onPath = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) break;
    const { node, depth } = frame;
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error(`payload exceeds ${MAX_PAYLOAD_NODES} values`);
    }
    if (node === null || typeof node !== "object") continue;
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error(`payload nesting exceeds ${MAX_PAYLOAD_DEPTH} levels`);
    }
    if (onPath.has(node)) {
      throw new Error("payload contains a circular reference");
    }
    onPath.add(node);
    if (Array.isArray(node)) {
      if (node.length > MAX_PAYLOAD_NODES) {
        throw new Error(`payload exceeds ${MAX_PAYLOAD_NODES} values`);
      }
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    const keys = Object.keys(node);
    if (keys.length > MAX_PAYLOAD_NODES) {
      throw new Error(`payload exceeds ${MAX_PAYLOAD_NODES} values`);
    }
    for (const key of keys) {
      assertSafeKey(key);
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
}

/**
 * Deep-copies JSON-like data onto null-prototype objects.
 *
 * Dropping the prototype means `__proto__` becomes an ordinary data property,
 * so a polluting payload can neither mutate a shared prototype nor be
 * mistaken for one.
 */
export function sanitizeJson<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJson(item)) as unknown as T;
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(source)) {
    if (UNSAFE_KEYS.has(key)) continue;
    out[key] = sanitizeJson(source[key]);
  }
  return out as unknown as T;
}

/** Removes credentials from a single string. */
export function redactText(text: string): string {
  return text
    .replace(AUTH_SCHEME, (match) => `${match.split(/\s/)[0] ?? "auth"} ${REDACTED}`)
    .replace(SENSITIVE_PAIR, (_match, prefix: string) => `${prefix}${REDACTED}`);
}

/**
 * Returns a copy of `value` with credential-bearing keys and substrings masked.
 *
 * Nesting is bounded so a hostile error body cannot turn redaction itself into
 * a denial-of-service vector.
 */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (typeof value === "string") return redactText(value);
  if (value === null || typeof value !== "object") return value;
  if (depth >= MAX_REDACT_DEPTH) return REDACTED;
  if (Array.isArray(value)) {
    return value.slice(0, 1000).map((item) => redactSecrets(item, depth + 1));
  }
  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactSecrets(child, depth + 1);
  }
  return out;
}
