/**
 * Input guards shared by the SDK client and the MCP server: header, path,
 * query and JSON payload validation against hostile input.
 */
import type { QueryValues } from "./types";

/** Header names allowed by RFC 7230 token syntax. */
export const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
/** Control characters that must never reach a header value. */
export const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;
/** Percent-encoded path separators or dot segments. */
export const ENCODED_SEPARATOR_RE = /%2e|%2f|%5c/i;
/** Keys that would pollute an object prototype. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

export const MAX_JSON_DEPTH = 32;
export const MAX_JSON_ITEMS = 10_000;
export const MAX_JSON_KEYS = 1_000;
export const MAX_PAYLOAD_BYTES = 1_048_576;
export const MAX_PATH_SEGMENT = 2_048;

/** Rejects header names and values that could smuggle a second header. */
export function sanitizeHeaderValue(name: string, value: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error("Invalid header name");
  }
  if (CONTROL_CHARS_RE.test(value)) {
    throw new Error(`Invalid character in header value for ${name}`);
  }
  return value;
}

/** Walks a JSON value, refusing prototype keys, cycles-sized payloads and deep nesting. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_JSON_ITEMS) {
      throw new Error("Payload array too large");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_JSON_KEYS) {
    throw new Error("Payload object has too many keys");
  }
  for (const [key, entry] of entries) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe JSON key: ${key}`);
    }
    assertSafeJson(entry, depth + 1);
  }
}

/** Serialises a guarded JSON payload and enforces the byte ceiling. */
export function serializeBody(body: unknown): string {
  assertSafeJson(body);
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Payload is not serialisable");
  }
  if (new TextEncoder().encode(text).length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload too large");
  }
  return text;
}

function decodeLoose(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function unsafeSegment(candidate: string): boolean {
  return (
    candidate.length === 0 ||
    candidate.length > MAX_PATH_SEGMENT ||
    candidate === "." ||
    candidate.includes("..") ||
    /[\\/]/.test(candidate) ||
    CONTROL_CHARS_RE.test(candidate) ||
    UNSAFE_KEYS.has(candidate)
  );
}

/** Encodes one path parameter, refusing traversal and encoded separators. */
export function safePathSegment(key: string, value: string): string {
  if (unsafeSegment(value) || unsafeSegment(decodeLoose(value)) || ENCODED_SEPARATOR_RE.test(value)) {
    throw new Error(`Unsafe path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

/** Expands `{name}` placeholders of a path template with guarded values. */
export function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return safePathSegment(key, String(value));
  });
}

/** Appends guarded query parameters to a URL, dropping empty values. */
export function appendQuery(url: URL, query: QueryValues): void {
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) {
      continue;
    }
    if (UNSAFE_KEYS.has(key) || CONTROL_CHARS_RE.test(key)) {
      throw new Error("Unsafe query parameter name");
    }
    const text = typeof value === "object" ? value.join(",") : String(value);
    if (text.length === 0) {
      continue;
    }
    if (CONTROL_CHARS_RE.test(text)) {
      throw new Error(`Unsafe query parameter value for ${key}`);
    }
    url.searchParams.set(key, text);
  }
}

/**
 * Resolves `path` against `baseUrl` and refuses protocol-relative paths,
 * credential-bearing bases and any origin change (SSRF guard).
 */
export function buildClientUrl(baseUrl: string, path: string, query?: QueryValues): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//")) {
    throw new Error("Protocol-relative paths are not allowed");
  }
  const parsedBase = new URL(base);
  if (parsedBase.username.length > 0 || parsedBase.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  const url = new URL(`${base}${relative}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== parsedBase.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (query) {
    appendQuery(url, query);
  }
  return url;
}

/** Bounded backoff delay, honouring a `Retry-After` header. */
export function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Parses a JSON response body, keeping raw text for non-JSON error payloads. */
export function parseBody(text: string, ok: boolean, ApiErrorClass: new (m: string, s: number, b: unknown) => Error): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiErrorClass("Malformed JSON response", 200, text);
    }
    return text;
  }
}
