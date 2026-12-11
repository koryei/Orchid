/**
 * Hostile-input guards for the Google Tag Manager v1 SDK and MCP server.
 *
 * Every value that can reach a URL, a header or `JSON.stringify` is treated as
 * untrusted: path parameters may not smuggle separators or traversal, query and
 * body keys may not rewrite a prototype, bodies are bounded before parsing, and
 * anything that can end up in an error message is scrubbed of credentials.
 */
import { ApiError, assertBoundedValue, redactSecrets } from "@factory/core";

/** Longest accepted path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;
/** Longest accepted query parameter value. */
export const MAX_QUERY_VALUE_LENGTH = 4096;
/** Deepest accepted request body. */
export const MAX_BODY_DEPTH = 32;
/** Largest accepted request body node count. */
export const MAX_BODY_NODES = 20_000;
/** Longest accepted request body string. */
export const MAX_BODY_STRING = 1_000_000;

/** Keys that can rewrite an object prototype when merged or spread. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Percent-encoded separators, dots and NUL bytes. */
const ENCODED_DANGER = /%2e|%2f|%5c|%00|%0d|%0a/i;

/** Control characters, which would break a URL or a header line. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Conservative query parameter name alphabet. */
const QUERY_NAME = /^[A-Za-z0-9$._\-[\]]{1,128}$/;

/**
 * Validates one path parameter: non-empty, bounded, free of control
 * characters, separators, traversal sequences and encoded equivalents.
 *
 * @throws Error when the value could escape its single path segment.
 */
export function assertSafePathParam(name: string, value: string): void {
  if (value === "") {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  if (
    value === "." ||
    value === ".." ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    value.includes("?") ||
    value.includes("#") ||
    ENCODED_DANGER.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
}

/** Non-throwing form of {@link assertSafePathParam}, used by Zod refinements. */
export function isSafePathParam(value: string): boolean {
  try {
    assertSafePathParam("path", value);
    return true;
  } catch {
    return false;
  }
}

/** Rejects a query parameter name that is malformed or prototype-polluting. */
export function assertSafeQueryKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden query parameter: ${key}`);
  }
  if (!QUERY_NAME.test(key)) {
    throw new Error("Unsafe query parameter name");
  }
}

/** Rejects a query value carrying CRLF, NUL or an oversized payload. */
export function assertSafeQueryValue(value: string): void {
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query parameter value too long");
  }
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Unsafe query parameter value");
  }
}

/** Validates every key and value of a query bag, including repeated values. */
export function assertSafeQuery(query: unknown): void {
  if (query === null || typeof query !== "object" || Array.isArray(query)) {
    return;
  }
  for (const [key, value] of Object.entries(query as Record<string, unknown>)) {
    assertSafeQueryKey(key);
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        assertSafeQueryValue(String(item));
      }
      continue;
    }
    assertSafeQueryValue(String(value));
  }
}

/**
 * Bounds a request body: rejects prototype-polluting keys, excessive nesting,
 * runaway node counts and oversized strings before it is serialized.
 *
 * @throws Error when the body is hostile or oversized.
 */
export function assertSafeBody(body: unknown): void {
  if (body === undefined) {
    return;
  }
  try {
    assertBoundedValue(body, {
      maxDepth: MAX_BODY_DEPTH,
      maxNodes: MAX_BODY_NODES,
      maxString: MAX_BODY_STRING,
    });
  } catch (error) {
    const detail = error instanceof Error ? error.message : "invalid value";
    throw new Error(`Unsafe request body: ${detail}`);
  }
}

/** Non-throwing form of {@link assertSafeBody}, used by Zod refinements. */
export function isSafeBody(body: unknown): boolean {
  try {
    assertSafeBody(body);
    return true;
  } catch {
    return false;
  }
}

/** True when the value is a plain JSON object rather than an array or null. */
export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validates a base URL: http(s) only, no embedded credentials (which would let
 * a crafted URL override the origin), no query and no fragment.
 *
 * @throws Error for an unsafe base URL.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not carry a query or fragment");
  }
  return url;
}

/** Rejects a literal path carrying traversal segments or a protocol-relative prefix. */
export function assertSafeRoutePath(path: string): void {
  if (/[\r\n\0]/.test(path)) {
    throw new Error("Unsafe route path");
  }
  if (path.startsWith("//") || path.includes("\\")) {
    throw new Error("Unsafe route path");
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Unsafe route path");
    }
  }
}

/** Replaces credential-shaped text and every known secret with a placeholder. */
export function scrubText(text: string, secrets: readonly string[]): string {
  let out = redactSecrets(text);
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Deep copy of a value with secrets removed and prototype keys dropped. */
export function scrubValue(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > 8) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return scrubText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = scrubValue(child, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Rewrites any failure into an error whose message and body never carry a
 * credential, preserving the HTTP status of an {@link ApiError}.
 */
export function sanitizeError(error: unknown, secrets: readonly string[]): Error {
  const raw = error instanceof Error ? error.message : "Request failed";
  const message = scrubText(raw, secrets);
  if (error instanceof ApiError) {
    return new ApiError(message, error.status, scrubValue(error.body, secrets));
  }
  return new Error(message);
}

/** Non-throwing form of {@link assertSafeQueryValue}, used by Zod refinements. */
export function isSafeQueryValue(value: string): boolean {
  try {
    assertSafeQueryValue(value);
    return true;
  } catch {
    return false;
  }
}

/** JSONP callback names are identifiers only, so a hostile name cannot inject script. */
const CALLBACK_NAME = /^[A-Za-z_$][A-Za-z0-9_$.]{0,63}$/;

/** True when a JSONP callback name is a plain dotted identifier. */
export function isSafeCallbackName(value: string): boolean {
  return CALLBACK_NAME.test(value);
}

/**
 * Validates the shape of a base URL without enforcing its protocol, so a client
 * can be constructed for any origin but only ever sends HTTP(S) requests.
 *
 * @throws Error when the URL embeds credentials or carries a query or fragment.
 */
export function assertSafeBaseUrlShape(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not carry a query or fragment");
  }
  return url;
}

/** Enforces http(s) only, so a `file:` or `data:` origin can never be used. */
export function assertHttpProtocol(url: URL): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
}
