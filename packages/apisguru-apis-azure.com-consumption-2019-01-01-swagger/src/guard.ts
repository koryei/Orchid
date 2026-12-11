/**
 * Hostile-input guards shared by the SDK transport and the semantic MCP layer.
 *
 * Every helper here is pure and zero-dependency so it can be tree-shaken away
 * when the SDK is bundled.
 */

/** Control characters (including CR and LF) are never valid in a URL or header. */
const CONTROL = /[\u0000-\u001f\u007f]/;

/** RFC 7230 token characters allowed in a header field name. */
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/;

/** Keys that can rewrite an object prototype when merged or assigned. */
const UNSAFE_KEY = /^(?:__proto__|constructor|prototype)$/;

/** Dot segments, encoded slashes/backslashes and raw separators. */
const TRAVERSAL = /%2e|%2f|%5c|(?:^|[/\\])\.\.?(?:[/\\]|$)|[/\\]/i;

/** Longest accepted path or query value. */
export const MAX_PARAM = 2048;

/** Largest accepted JSON request body. */
export const MAX_BODY = 1_000_000;

/** Deepest accepted JSON request body. */
export const MAX_DEPTH = 24;

/** Rejection message for a hostile path parameter. */
export const TRAVERSAL_MESSAGE = "Path traversal segment rejected";

/** Rejection message for a cross-origin / absolute URL injection attempt. */
export const SSRF_MESSAGE = "URL origin mismatch (SSRF blocked)";

/** Rejection message for an unsafe object key. */
export const UNSAFE_KEY_MESSAGE = "Unsafe object key rejected";

/** Redaction marker substituted for a leaked credential. */
export const REDACTED = "[REDACTED]";

/** Validate a header value, rejecting CRLF and other control characters. */
export function cleanHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Validate a header field name before it reaches `Headers.set`. */
export function guardHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject control characters smuggled into a request path. */
export function guardPath(path: string): void {
  if (CONTROL.test(path)) {
    throw new Error("Invalid control character in path");
  }
}

/** Reject an oversized value (denial-of-service guard). */
export function guardLength(value: string, label: string, max = MAX_PARAM): string {
  if (value.length > max) {
    throw new Error(`${label} too long`);
  }
  return value;
}

/** Reject a value that nests objects deeper than {@link MAX_DEPTH}. */
export function guardDepth(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      guardDepth(item, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    guardDepth(record[key], depth + 1);
  }
}

/** Validate and encode one path segment (never allows a separator through). */
export function guardSegment(value: string): string {
  guardLength(value, "Path parameter");
  if (TRAVERSAL.test(value)) {
    throw new Error(TRAVERSAL_MESSAGE);
  }
  return encodeURIComponent(value);
}

/** Validate one query-string value. */
export function guardQueryValue(value: string, key: string): string {
  guardLength(value, `Query parameter ${key}`);
  return value;
}

/** Reject prototype-polluting keys in a query/options record. */
export function guardKey(key: string): void {
  if (UNSAFE_KEY.test(key)) {
    throw new Error(`${UNSAFE_KEY_MESSAGE}: ${key}`);
  }
}

/** True when a key could pollute a prototype. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEY.test(key);
}

/** Replace every occurrence of a credential inside a string. */
export function redactText(text: string, secret: string | undefined): string {
  if (!secret || secret.length === 0) {
    return text;
  }
  return text.split(secret).join(REDACTED);
}

/** Deep-copy a value while redacting a credential and dropping unsafe keys. */
export function redactValue(value: unknown, secret: string | undefined, depth = 0): unknown {
  if (typeof value === "string") {
    return redactText(value, secret);
  }
  if (value === null || typeof value !== "object" || depth >= 8) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secret, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source)) {
    if (isUnsafeKey(key)) {
      continue;
    }
    Object.defineProperty(out, key, {
      value: redactValue(source[key], secret, depth + 1),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}
