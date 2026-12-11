/**
 * Hostile-input guards shared by the SDK client and the MCP server.
 *
 * Every value that can reach a URL path, a URL query, a header or a JSON body
 * is validated here first, so a single place refuses SSRF origin overrides,
 * path traversal, prototype pollution, CRLF injection and oversized payloads.
 */

/** Longest accepted path/query parameter value. */
export const MAX_PARAM_LENGTH = 512;

/** Longest accepted JSON request body, in characters. */
export const MAX_BODY_LENGTH = 1_000_000;

/** Deepest accepted JSON nesting level. */
export const MAX_DEPTH = 16;

/** Set of property names that would mutate an object prototype. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Header names controlled by the client, which callers may not override. */
export const RESERVED_HEADERS = new Set(["authorization", "host", "content-length", "accept", "content-type"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;

/**
 * Reject any string that could break out of a URL path segment, a query
 * value or a header: CRLF, NUL/control characters, traversal sequences and
 * encoded (including double-encoded) separators. A plain separator is allowed
 * because it is percent-encoded afterwards.
 */
export function assertSafeSegment(value: string, label: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Invalid ${label}: value exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid ${label}: control or CRLF characters are not allowed`);
  }
  const lowered = value.toLowerCase().replace(/\\/g, "/");
  if (lowered.includes("../") || lowered.includes("/..") || lowered === ".." || lowered.startsWith("..")) {
    throw new Error(`Invalid ${label}: path traversal is not allowed`);
  }
  if (/%2e/i.test(value) || /%2f/i.test(value) || /%5c/i.test(value) || /%00/i.test(value)) {
    throw new Error(`Invalid ${label}: encoded path separators are not allowed`);
  }
  if (/%25(2e|2f|5c|00)/i.test(value)) {
    throw new Error(`Invalid ${label}: double-encoded path separators are not allowed`);
  }
  return value;
}

/**
 * Validate the API base URL. Only absolute http(s) URLs are accepted, and
 * loopback, link-local, private and cloud-metadata hosts are refused so a
 * caller cannot aim the client at an internal service.
 */
export function assertSafeBaseUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid baseUrl: not an absolute URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  const blocked =
    host === "" ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".internal") ||
    host.endsWith(".local") ||
    host === "metadata.google.internal" ||
    host === "0.0.0.0" ||
    host === "::1" ||
    host === "::" ||
    host.startsWith("::") ||
    host.startsWith("127.") ||
    host.startsWith("169.254.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("fc") ||
    host.startsWith("fd") ||
    host.startsWith("fe80") ||
    (IPV4.test(host) && host.startsWith("172.") && Number(host.split(".")[1]) >= 16 && Number(host.split(".")[1]) <= 31);
  if (blocked) {
    throw new Error("Unsafe baseUrl: internal, loopback or metadata hosts are blocked (SSRF)");
  }
  if (url.username || url.password) {
    throw new Error("Invalid baseUrl: credentials are not allowed");
  }
  return raw;
}

/** Validate a header value: no CRLF, no control characters, no oversized payload. */
export function assertSafeHeader(value: string, name: string): string {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`Invalid header ${name}: value too long`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[^\t\u0020-\u007e\u0080-\u00ff]/.test(value)) {
    throw new Error(`Invalid header ${name}: non-ASCII characters are not allowed`);
  }
  return value;
}

/** Validate a caller-supplied header map, refusing reserved names and bad values. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    if (RESERVED_HEADERS.has(name.toLowerCase())) {
      throw new Error(`Invalid header ${name}: header is reserved by the client`);
    }
    if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
      throw new Error(`Invalid header name: ${name}`);
    }
    assertSafeHeader(value, name);
  }
}

/** Refuse a property name that could mutate an object prototype. */
export function assertSafeKeyName(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Prototype pollution blocked: forbidden key "${key}"`);
  }
}

/**
 * Walk a JSON value, refusing prototype-mutating keys at any depth and
 * refusing payloads that are too large or nested too deeply (ReDoS / DoS).
 */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error(`Invalid body: nesting deeper than ${MAX_DEPTH} levels`);
  }
  if (value === null || typeof value !== "object") {
    if (typeof value === "string" && value.length > MAX_BODY_LENGTH) {
      throw new Error("Invalid body: string value too large");
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 10_000) {
      throw new Error("Invalid body: array too large");
    }
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKeyName(key);
    assertSafeJson(entry, depth + 1);
  }
}

/** Serialize a request body after validating size, depth and prototype keys. */
export function safeJsonStringify(body: unknown): string {
  assertSafeJson(body);
  const text = JSON.stringify(body);
  if (text === undefined) {
    throw new Error("Invalid body: not serializable to JSON");
  }
  if (text.length > MAX_BODY_LENGTH) {
    throw new Error("Invalid body: payload too large");
  }
  return text;
}

/** Event handler attached to a caller signal. */
export type AbortForward = () => void;

/** Attach an abort forwarder and return the matching detach function. */
export function forwardAbort(signal: AbortSignal | undefined, controller: AbortController): AbortForward | null {
  if (!signal) {
    return null;
  }
  const forward: AbortForward = () => controller.abort();
  if (signal.aborted) {
    forward();
    return null;
  }
  signal.addEventListener("abort", forward, { once: true });
  return forward;
}
