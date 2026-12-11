/**
 * URL and header hardening for the App Store Connect transport.
 *
 * Every helper here treats its input as hostile: origins are pinned, path
 * segments cannot traverse or smuggle a scheme, query keys cannot pollute a
 * prototype, and header values cannot inject a second header through CR/LF.
 */

/** Query keys that would pollute an object prototype. */
const PROTO_KEYS = new Set(["__proto__", "constructor", "prototype"]);
/** C0 controls plus DEL. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._~+/=-]+/g;
const SENSITIVE_QUERY_KEYS = new Set([
  "access_token",
  "apikey",
  "api_key",
  "auth",
  "authorization",
  "key",
  "password",
  "secret",
  "token",
]);
const MAX_QUERY_KEY_LENGTH = 512;

/**
 * Rejects header names or values that could smuggle a second header through
 * CR/LF injection. Returns the value unchanged when it is safe.
 */
export function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header containing CR, LF or control characters");
  }
  return value;
}

/** Removes bearer credentials from a free-form message. */
export function sanitizeMessage(message: string): string {
  return message.replace(BEARER_RE, "Bearer [redacted]");
}

/** Masks credential-bearing query parameters before a URL is logged. */
export function redactUrl(rawUrl: string): string {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return sanitizeMessage(rawUrl);
  }
  for (const key of [...url.searchParams.keys()]) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
      url.searchParams.set(key, "[redacted]");
    }
  }
  url.username = "";
  url.password = "";
  return url.toString();
}

function assertSafeQueryKey(key: string): void {
  if (PROTO_KEYS.has(key)) {
    throw new Error(`Refusing to send a prototype-polluting query key: ${key}`);
  }
  if (CONTROL_CHARS.test(key)) {
    throw new Error("Refusing to send a query key containing control characters");
  }
  if (key.length === 0 || key.length > MAX_QUERY_KEY_LENGTH) {
    throw new Error("Query key length out of the accepted range");
  }
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Path parameter must not contain CR, LF or control characters");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/** Query values accepted by the transport. */
export type QueryValue = string | number | boolean | readonly string[];

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal) or pollute a
 * prototype through the query string.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue | undefined>
): string {
  if (CONTROL_CHARS.test(baseUrl)) {
    throw new Error("Base URL must not contain control characters");
  }
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (
    CONTROL_CHARS.test(pathTemplate) ||
    pathTemplate.includes("://") ||
    pathTemplate.startsWith("//")
  ) {
    throw new Error("Path template must be a relative path without control characters");
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  if (resolved.startsWith("//")) {
    throw new Error("Resolved path must not be protocol-relative");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      assertSafeQueryKey(key);
      url.searchParams.set(key, typeof value === "object" ? value.join(",") : String(value));
    }
  }
  return url.toString();
}
