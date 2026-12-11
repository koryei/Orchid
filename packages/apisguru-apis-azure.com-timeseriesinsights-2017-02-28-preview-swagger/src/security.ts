/**
 * Hostile-input hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper is pure and uses only Web Standards so the SDK stays
 * zero-dependency. The primitives cover SSRF/origin overrides, path traversal,
 * prototype pollution, CRLF/header injection, payload-size denial of service and
 * secret leakage in error messages.
 */

/** Keys able to pollute `Object.prototype` when merged or indexed blindly. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Deepest JSON structure accepted from a caller or from a response body. */
export const MAX_JSON_DEPTH = 32;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Loopback hosts allowed to use plain `http` (local mock servers only). */
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

/** Query value accepted by {@link buildSameOriginUrl}. */
export type UrlQueryValue = string | number | boolean | null | undefined;

/**
 * Reject CR, LF and NUL so a value can never split a header or inject one.
 * The message never echoes the value, which may be an auth token.
 */
export function sanitizeHeaderValue(value: string, label = "header"): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label} value`);
  }
  return value;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Remove every occurrence of a secret from a message, then mask any remaining
 * `Bearer <credential>` shape. Used before an error reaches a log or a tool result.
 */
export function redactSecrets(message: string, secret?: string): string {
  let output = message;
  if (secret !== undefined && secret.length > 0) {
    output = output.split(secret).join("[redacted]");
  }
  return output.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/g, "Bearer [redacted]");
}

/** Percent-decode repeatedly so double/triple encoding cannot hide a payload. */
export function decodeFully(value: string, rounds = 3): string {
  let current = value;
  for (let round = 0; round < rounds; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Encode one path parameter, refusing traversal, separators and control
 * characters in any encoding depth (`..`, `%2e%2e`, `a/../b`, `a%2Fb`).
 */
export function encodePathSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Control character in path parameter: ${key}`);
  }
  const decoded = decodeFully(value);
  const parts = decoded.split(/[\\/]/);
  const hostile =
    decoded.includes("/") ||
    decoded.includes("\\") ||
    decoded.includes("\u0000") ||
    parts.some((part) => part === "." || part === "..");
  if (hostile) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Validate a base URL: http(s) only, no embedded credentials, no query/fragment. */
export function normalizeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  if (url.protocol === "http:" && !LOOPBACK_HOSTS.has(url.hostname)) {
    throw new Error("Insecure base URL: https is required");
  }
  return url;
}

/**
 * Build a URL that can never leave the configured origin: the path is always
 * treated as relative (so `https://evil.test`, `//evil.test` and `/\evil.test`
 * collapse back onto the base host) and every query key/value is CRLF-checked.
 */
export function buildSameOriginUrl(
  baseUrl: string,
  path: string,
  query?: Readonly<Record<string, UrlQueryValue>>
): URL {
  const base = normalizeBaseUrl(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== base.origin || url.host !== base.host) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(
        sanitizeHeaderValue(key, "query"),
        sanitizeHeaderValue(String(value), "query")
      );
    }
  }
  return url;
}

/**
 * Deep-copy JSON dropping `__proto__`, `constructor` and `prototype` keys.
 * Assignment uses `defineProperty` so a hostile key can never reach a setter.
 * Recursion is bounded by {@link MAX_JSON_DEPTH}, which keeps the stack safe.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      Object.defineProperty(output, key, {
        value: sanitizeJson(entry, depth + 1),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return output;
  }
  return value;
}

/**
 * Iteratively inspect a JSON value for hostile keys, excessive depth or node
 * count. Returns a human readable reason when rejected, or `null` when safe.
 * Iterative traversal cannot overflow the stack on adversarial input.
 */
export function inspectJson(value: unknown, maxDepth = 8, maxNodes = 2000): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      return "Payload too large";
    }
    if (item.depth > maxDepth) {
      return "Payload nesting too deep";
    }
    if (Array.isArray(item.value)) {
      for (const child of item.value) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
    } else if (item.value !== null && typeof item.value === "object") {
      for (const [key, child] of Object.entries(item.value)) {
        if (UNSAFE_KEYS.has(key)) {
          return `Unsafe key rejected: ${key}`;
        }
        stack.push({ value: child, depth: item.depth + 1 });
      }
    }
  }
  return null;
}
