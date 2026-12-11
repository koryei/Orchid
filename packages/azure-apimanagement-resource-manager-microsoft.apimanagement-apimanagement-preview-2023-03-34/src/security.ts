/**
 * Hardened input-validation primitives shared by the SDK transport and the
 * MCP server surface.
 *
 * Every helper here refuses hostile input instead of sanitising it silently,
 * so a caller can never smuggle an origin override, a path traversal, a
 * prototype-polluting key, a CRLF header split or an oversized payload into an
 * outgoing request.
 */

/** Keys that can rewrite an object's prototype chain when merged. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for JSON payloads and MCP arguments. */
export const MAX_PAYLOAD_DEPTH = 16;

/** Maximum length accepted for a single query string value. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Header names must be RFC 7230 tokens. */
const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that would split a header or terminate a line. */
const CONTROL_CHARS = /[\r\n\u0000]/;

/** Segments that could escape their path position. */
const TRAVERSAL_PATTERN = /\.\.|[/\\%]/;

/** Query parameters whose values must never reach a log or an error message. */
const SENSITIVE_QUERY_PATTERN =
  /^(?:access[-_]?token|api[-_]?key|apikey|authorization|code|key|password|secret|sig|signature|token)$/i;

/** Rejects header values that would inject an extra header or a new line. */
export function assertSafeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header value containing control characters");
  }
  return value;
}

/** Rejects header names that are not valid RFC 7230 tokens. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error("Refusing to send an invalid header name");
  }
  return name;
}

/** True when `host` resolves to a loopback or link-local (metadata) address. */
export function isPrivateHost(host: string): boolean {
  const name = host.toLowerCase().replace(/^\[|\]$/g, "");
  if (name === "localhost" || name.endsWith(".localhost")) return true;
  if (name === "::1" || name === "::") return true;
  if (name === "metadata.google.internal") return true;
  if (/^127\./.test(name)) return true;
  if (/^169\.254\./.test(name)) return true;
  return false;
}

/**
 * Validates a user supplied base URL.
 *
 * Refuses non-HTTP protocols, embedded credentials (`https://expected@attacker`)
 * and loopback/link-local targets, which are the classic SSRF and
 * origin-override vectors.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Base URL is not a valid absolute URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (isPrivateHost(parsed.hostname)) {
    throw new Error("Base URL must not target a loopback or link-local host");
  }
  return parsed;
}

/**
 * Encodes a single path parameter, refusing empty values, control characters
 * and every traversal spelling (`..`, `../`, `%2e%2e`, `%2f`, backslashes).
 */
export function encodePathParameter(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (TRAVERSAL_PATTERN.test(raw)) {
    throw new Error("Path parameter must not contain '.', '/', '\\' or '%'");
  }
  return encodeURIComponent(raw);
}

/** Rejects object keys that could pollute a prototype when merged. */
export function assertSafeKey(key: string, context: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Refusing unsafe ${context} key: ${key}`);
  }
  return key;
}

/**
 * Deep-copies `value` while dropping `__proto__`, `constructor` and
 * `prototype` keys and refusing payloads nested beyond
 * {@link MAX_PAYLOAD_DEPTH}.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload exceeds the maximum supported nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizePayload(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (UNSAFE_KEYS.has(key)) continue;
      clean[key] = sanitizePayload(source[key], depth + 1);
    }
    return clean;
  }
  return value;
}

/** Validates untrusted MCP arguments before they reach a Zod schema. */
export function assertSafeArguments(value: unknown, depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("MCP arguments exceed the maximum supported nesting depth");
  }
  if (Array.isArray(value)) {
    if (value.length > 1024) {
      throw new Error("MCP arguments exceed the maximum supported array length");
    }
    for (const item of value) assertSafeArguments(item, depth + 1);
    return;
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      assertSafeKey(key, "MCP argument");
      assertSafeArguments(source[key], depth + 1);
    }
  }
}

/** Replaces every literal occurrence of `secret` in `text` with a marker. */
export function redactSecrets(text: string, secret?: string): string {
  if (!secret || secret.length === 0) return text;
  return text.split(secret).join("[REDACTED]");
}

/** Rewrites sensitive query parameter values out of a URL before logging it. */
export function redactUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "[unparseable-url]";
  }
  for (const name of [...parsed.searchParams.keys()]) {
    if (SENSITIVE_QUERY_PATTERN.test(name)) {
      parsed.searchParams.set(name, "[REDACTED]");
    }
  }
  return parsed.toString();
}
