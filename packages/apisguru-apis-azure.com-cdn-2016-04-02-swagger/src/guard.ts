/**
 * Input hardening for the CDN SDK: path traversal, SSRF, prototype pollution,
 * CRLF header injection, payload denial-of-service and secret redaction.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c|00)/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const PRIVATE_HOST =
  /^(?:localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|\[::1\]|::1$)/i;
const SECRET_KEY = /(?:^|[-_])(?:token|secret|password|passwd|key|authorization|cookie|credential)(?:$|[-_])/i;

/** Maximum byte budget accepted for a serialised JSON request body. */
export const MAX_BODY_BYTES = 1_000_000;

export interface JsonLimits {
  maxDepth?: number;
  maxString?: number;
  maxKeys?: number;
  maxArray?: number;
  maxBytes?: number;
}

/**
 * Rejects traversal, encoded traversal, control characters and oversized values
 * before they are interpolated into a request path. Never echoes the value.
 */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > 1024) {
    throw new Error("Unsafe path parameter");
  }
  if (raw.includes("..") || raw.includes("\\") || CONTROL_CHARS.test(raw) || ENCODED_TRAVERSAL.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Unsafe path parameter");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/** Substitutes every `{name}` placeholder of an OpenAPI path template. */
export function buildPath(template: string, params: Record<string, string>): string {
  if (template.length === 0 || template.length > 2048 || CONTROL_CHARS.test(template)) {
    throw new Error("Unsafe path template");
  }
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  const normalized = resolved.replace(/\/{2,}/g, "/");
  return normalized.startsWith("/") ? normalized : `/${normalized}`;
}

/** Validates a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (typeof name !== "string" || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Rejects CR/LF/NUL and oversized header values (response splitting). */
export function sanitizeHeaderValue(value: string): string {
  if (typeof value !== "string" || value.length > 8192 || /[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validates a DNS host name and refuses loopback, link-local and RFC1918 targets. */
export function sanitizeHostName(host: string): string {
  const raw = String(host).trim();
  if (raw.length === 0 || raw.length > 253) {
    throw new Error("Invalid host name");
  }
  if (CONTROL_CHARS.test(raw) || /[\s/\\@#"']/.test(raw) || raw.includes("://")) {
    throw new Error("Invalid host name");
  }
  if (raw.includes("..") || raw.startsWith(".") || raw.endsWith(".")) {
    throw new Error("Invalid host name");
  }
  if (PRIVATE_HOST.test(raw.toLowerCase())) {
    throw new Error("Host name resolves to a private address");
  }
  return raw;
}

/** Parses a base URL and refuses credentials, odd schemes and traversal paths. */
export function parseBaseUrl(baseUrl: string): URL {
  const raw = String(baseUrl);
  if (CONTROL_CHARS.test(raw) || raw.includes("..") || ENCODED_TRAVERSAL.test(raw)) {
    throw new Error("Base URL path must not contain traversal sequences");
  }
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.hostname.length === 0) {
    throw new Error("Base URL must have a host");
  }
  return url;
}

function walkJson(node: unknown, depth: number, seen: WeakSet<object>, limits: Required<JsonLimits>): void {
  if (depth > limits.maxDepth) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof node === "string") {
    if (node.length > limits.maxString) {
      throw new Error("Payload string too long");
    }
    return;
  }
  if (node === null || node === undefined || typeof node === "number" || typeof node === "boolean") {
    return;
  }
  if (typeof node !== "object") {
    throw new Error("Unsupported payload value");
  }
  const record = node as Record<string, unknown>;
  if (seen.has(record)) {
    throw new Error("Cyclic payload");
  }
  seen.add(record);
  if (Array.isArray(record) && record.length > limits.maxArray) {
    throw new Error("Payload array too long");
  }
  const keys = Object.keys(record);
  if (keys.length > limits.maxKeys) {
    throw new Error("Payload object has too many keys");
  }
  for (const key of keys) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error("Unsafe object key in payload");
    }
    walkJson(record[key], depth + 1, seen, limits);
  }
  seen.delete(record);
}

/** Rejects prototype-pollution keys, cycles, deep nesting and oversized payloads. */
export function assertSafeJson(value: unknown, limits: JsonLimits = {}): void {
  walkJson(value, 0, new WeakSet<object>(), {
    maxDepth: limits.maxDepth ?? 12,
    maxString: limits.maxString ?? 4096,
    maxKeys: limits.maxKeys ?? 256,
    maxArray: limits.maxArray ?? 512,
    maxBytes: limits.maxBytes ?? MAX_BODY_BYTES,
  });
}

/** Serialises a body only after it has passed the safety checks. */
export function safeJsonStringify(value: unknown, limits: JsonLimits = {}): string {
  assertSafeJson(value, limits);
  const text = JSON.stringify(value);
  if (text === undefined) {
    throw new Error("Payload is not serialisable");
  }
  if (text.length > (limits.maxBytes ?? MAX_BODY_BYTES)) {
    throw new Error("Payload too large");
  }
  return text;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /((?:sig|token|access_token|refresh_token|id_token|code|key|secret|password|authorization|api[-_]?key)=)[^&\s"',;]+/gi,
  /((?:authorization|proxy-authorization)["']?\s*[:=]\s*["']?)[^"',;\s]+/gi,
];

/** Masks bearer tokens and secret query/header values inside free-form text. */
export function redactSecrets(input: string): string {
  let output = input;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, "$1[REDACTED]");
  }
  return output;
}

/** Deep-redacts every string of an arbitrary value (error bodies, logs). */
export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return redactSecrets(value);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 100).map((entry) => redactValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      output[key] = SECRET_KEY.test(key) ? "[REDACTED]" : redactValue(entry, depth + 1);
    }
    return output;
  }
  return value;
}
