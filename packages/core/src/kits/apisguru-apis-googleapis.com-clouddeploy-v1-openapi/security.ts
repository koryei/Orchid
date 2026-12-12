/**
 * Origin locking, path encoding, header sanitizing, body hardening and secret
 * redaction for the Cloud Deploy SDK.
 *
 * Every request URL is derived from a configured base origin only, so a
 * hostile path parameter can never retarget a request (SSRF), and every header
 * value is checked for CR/LF before it reaches the wire (header injection).
 */
import type { PathParams, QueryParams } from "./types";

/** Maximum accepted depth of a JSON request body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum accepted serialized size (in characters) of a JSON request body. */
export const MAX_BODY_CHARS = 1_000_000;

/** Maximum accepted request URL length in characters. */
export const MAX_URL_CHARS = 8192;

/** Keys that would mutate an object prototype when merged. */
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Hostnames that a caller-supplied base URL may never point at. */
const BLOCKED_HOSTNAMES = new Set<string>(["", "localhost", "0.0.0.0", "[::1]", "::1", "169.254.169.254"]);

const PRIVATE_HOST = /^(?:127\.|10\.|192\.168\.|169\.254\.|0\.|\[::1\]|::1$|\[fd|\[fe80)/i;
const PRIVATE_172 = /^172\.(1[6-9]|2\d|3[01])\./;
const BAD_HOST_CHARS = /[\s/@\\#?%<>"'`;|]/;

/** Reject loopback, link-local, private-network and malformed hosts (SSRF). */
function checkHost(hostname: string): void {
  const host = hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(host) || PRIVATE_HOST.test(host) || PRIVATE_172.test(host)) {
    throw new Error("Blocked host: only public origins are allowed");
  }
  if (BAD_HOST_CHARS.test(host) || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new Error("Blocked host: invalid hostname");
  }
}

/** Validate a base URL: absolute http(s), no credentials, no private host. */
export function assertSafeBaseUrl(value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  checkHost(parsed.hostname);
  return parsed.origin;
}

/** Reject CR/LF and other control characters before a value reaches a header. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value.trim();
}

/** Reject a header name that is not a plain HTTP token. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/^(?:host|content-length|transfer-encoding)$/i.test(name)) {
    throw new Error(`Forbidden header name: ${name}`);
  }
  return name;
}

/**
 * Encode one path parameter value: slashes stay structural (Google resource
 * names are hierarchical) while every other character is percent-encoded.
 * Dot segments and their encoded forms are rejected so a value can never
 * escape its template prefix.
 */
export function encodePathValue(value: string): string {
  if (/[\0\r\n]/.test(value)) {
    throw new Error("Control character in path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      const decoded = (() => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      })();
      if (segment === "." || segment === ".." || decoded === "." || decoded === "..") {
        throw new Error("Path traversal segment rejected");
      }
      if (decoded.includes("/") || decoded.includes("\\") || decoded.includes("..")) {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Reject prototype-polluting keys and over-deep bodies before serialization.
 * Returns nothing; throws when the value is unsafe.
 */
export function assertSafeBody(value: unknown, depth = 0): void {
  if (value === null || typeof value !== "object") {
    return;
  }
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeBody(item, depth + 1);
    }
    return;
  }
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe object key rejected: ${key}`);
    }
    assertSafeBody(nested, depth + 1);
  }
}

/** Serialize a request body after validating its keys, depth and size. */
export function serializeBody(value: unknown): string {
  assertSafeBody(value);
  const text = JSON.stringify(value) ?? "";
  if (text.length > MAX_BODY_CHARS) {
    throw new Error("Request body too large");
  }
  return text;
}

/** Remove secrets from a message before it is surfaced or logged. */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message.replace(/(Bearer\s+)[^\s,;]+/gi, "$1[redacted]");
  out = out.replace(/(access_token=)[^&\s]+/gi, "$1[redacted]");
  for (const secret of secrets) {
    if (secret.length > 0) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** True when `key` would pollute an object prototype if merged. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Build a same-origin URL for one endpoint template: path parameters are
 * encoded, query values are validated, the API key is appended and the length
 * is bounded.
 */
export function buildRequestUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams: PathParams = {},
  query: QueryParams = {},
  apiKey?: string
): URL {
  const origin = assertSafeBaseUrl(baseUrl);
  if (!pathTemplate.startsWith("/")) {
    throw new Error("Endpoint path must be absolute");
  }
  const base = baseUrl.replace(/\/+$/, "");
  let relative = pathTemplate;
  for (const [key, value] of Object.entries(pathParams)) {
    relative = relative.split(`{${key}}`).join(encodePathValue(value));
  }
  if (relative.includes("{")) {
    throw new Error(`Unresolved path parameter in ${pathTemplate}`);
  }
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch");
  }
  for (const [key, value] of Object.entries(query)) {
    if (DANGEROUS_KEYS.has(key)) {
      throw new Error(`Unsafe query parameter rejected: ${key}`);
    }
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  if (apiKey !== undefined && !url.searchParams.has("key")) {
    url.searchParams.set("key", apiKey);
  }
  if (url.toString().length > MAX_URL_CHARS) {
    throw new Error("Request URL too long");
  }
  return url;
}
