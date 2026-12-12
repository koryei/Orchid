/**
 * Hostile-input guards of the Amazon CodeCatalyst SDK.
 *
 * Everything here treats its argument as untrusted: header names and values
 * are checked for CRLF smuggling, path parameters for traversal, payloads for
 * prototype-polluting keys and unbounded nesting, and anything that can reach
 * an error message for credential-shaped fields.
 */
import type { QueryValue } from "./types";

/** Object keys that may never reach a payload, query string or parsed result. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0 controls and DEL, the characters that enable header/CRLF injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters allowed in a header field name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** A single path segment made only of dots, optionally percent-encoded. */
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

/** Percent-encoded dot or slash sequences used to smuggle traversal. */
const ENCODED_SEPARATOR = /%(?:2e|2f|5c)/i;

/** Keys whose values are masked before an error is surfaced. */
const SENSITIVE_KEY =
  /(?:secret|token|password|credential|authorization|cookie|api[-_]?key|private[-_]?key)/i;

/** Maximum object nesting accepted in a payload or query string. */
const MAX_PAYLOAD_DEPTH = 32;

/** Placeholder written in place of a sensitive value. */
export const REDACTED = "[REDACTED]";

/** Rejects header names or values that could split the HTTP message. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeaderName(name);
    assertSafeHeaderValue(name, value);
  }
}

/** Rejects header names outside the RFC 7230 token grammar. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing invalid header name");
  }
}

/** Rejects CR/LF and other control characters in a header value. */
export function assertSafeHeaderValue(name: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing control characters in header "${name}"`);
  }
}

/** Rejects path separators, dot segments and control characters in a path parameter. */
export function assertSafePathParam(key: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing control characters in path parameter "${key}"`);
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Refusing path separators in path parameter "${key}"`);
  }
  if (DOT_SEGMENT.test(value) || ENCODED_SEPARATOR.test(value)) {
    throw new Error(`Refusing relative path segments in path parameter "${key}"`);
  }
}

/** Rejects prototype-polluting keys and non-plain objects at any depth. */
export function assertSafePayload(value: unknown, label = "payload", depth = 0): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error(`Refusing ${label}: nesting exceeds ${MAX_PAYLOAD_DEPTH} levels`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, label, depth + 1);
    }
    return;
  }
  const proto: unknown = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    throw new Error(`Refusing ${label}: only plain objects and arrays are accepted`);
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Refusing ${label}: unsafe key "${key}"`);
    }
    assertSafePayload(record[key], label, depth + 1);
  }
}

/** Masks credential-looking fields so errors never echo a token. */
export function redactSensitive(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  const record = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      continue;
    }
    out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redactSensitive(record[key]);
  }
  return out;
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  for (const segment of url.pathname.split("/")) {
    if (DOT_SEGMENT.test(segment)) {
      throw new Error("Refusing to send a request with a relative path segment");
    }
  }
  return url.toString();
}

/** Serialises query parameters, dropping undefined/empty values and unsafe keys. */
export function toQueryString(params: Record<string, QueryValue>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Refusing unsafe query key "${key}"`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (typeof value === "string" && CONTROL_CHARS.test(value)) {
      throw new Error(`Refusing control characters in query parameter "${key}"`);
    }
    search.append(key, String(value));
  }
  return search.toString();
}

/** True when a signal exists and has already fired. */
export function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}
