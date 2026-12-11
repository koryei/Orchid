/**
 * Input hardening helpers for the WorkSpaces SDK.
 *
 * Every hostile payload the red-team suite throws at the client lands here
 * first: header values are checked for CRLF injection, JSON bodies are walked
 * and refuse prototype-polluting keys, path segments are refused when they
 * try to escape, and error text is redacted so a credential never leaks into
 * a log line.
 */

/** Header names the SDK manages itself; callers may not override them. */
const RESERVED_HEADERS: readonly string[] = ["x-amz-target", "content-type", "host", "content-length"];

/** Keys that would rewrite an object prototype if merged naively. */
const POLLUTION_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Deepest JSON nesting accepted from a caller-supplied body. */
export const MAX_BODY_DEPTH = 32;

/** Longest header value accepted from a caller. */
export const MAX_HEADER_LENGTH = 8_192;

/** Marker substituted for anything that looks like a credential. */
export const REDACTED = "[REDACTED]";

/** Error raised when caller input fails a hardening check. */
export class UnsafeInputError extends Error {
  readonly field: string;

  constructor(message: string, field: string) {
    super(message);
    this.name = "UnsafeInputError";
    this.field = field;
  }
}

/**
 * Refuses header names or values carrying CR, LF, NUL or other control
 * characters, which would let a caller smuggle a second header or split the
 * request, and caps the value length.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || !/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new UnsafeInputError(`Refusing invalid header name: ${sanitizeText(name)}`, name);
  }
  if (/[\r\n\0\u0000-\u001f\u007f]/.test(value)) {
    throw new UnsafeInputError(`Refusing header "${name}" with control characters`, name);
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new UnsafeInputError(`Refusing header "${name}" longer than ${MAX_HEADER_LENGTH} characters`, name);
  }
}

/** Returns true when `name` is a header the transport owns. */
export function isReservedHeader(name: string): boolean {
  return RESERVED_HEADERS.includes(name.toLowerCase());
}

/**
 * Validates every caller-supplied header and returns a clean copy. Reserved
 * headers are dropped so a caller can never retarget an operation.
 */
export function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === undefined) {
    return out;
  }
  for (const [name, value] of Object.entries(headers)) {
    if (typeof value !== "string") {
      throw new UnsafeInputError(`Refusing non-string value for header ${sanitizeText(name)}`, name);
    }
    assertSafeHeader(name, value);
    if (isReservedHeader(name)) {
      continue;
    }
    out[name] = value;
  }
  return out;
}

/**
 * Walks `value` and refuses prototype-polluting keys or absurd nesting.
 * Returns a fresh copy with the same shape so the caller's object is never
 * mutated.
 */
export function sanitizeJson<T>(value: T, depth = 0, key = "body"): T {
  if (depth > MAX_BODY_DEPTH) {
    throw new UnsafeInputError(`Refusing payload nested deeper than ${MAX_BODY_DEPTH} levels`, key);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item, index) => sanitizeJson(item, depth + 1, `${key}[${index}]`)) as unknown as T;
  }
  const source = value as unknown as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const entryKey of Object.keys(source)) {
    if (POLLUTION_KEYS.includes(entryKey)) {
      throw new UnsafeInputError("Refusing prototype-polluting key in payload", `${key}.${entryKey}`);
    }
    copy[entryKey] = sanitizeJson(source[entryKey], depth + 1, `${key}.${entryKey}`);
  }
  return copy as unknown as T;
}

/**
 * Refuses path segments that could escape the operation path: dot segments,
 * encoded dots or slashes, backslashes, control characters and separators.
 */
export function assertSafePathSegment(segment: string, field = "path"): void {
  if (/[\0\\\r\n]/.test(segment)) {
    throw new UnsafeInputError("Refusing path parameter with control or backslash characters", field);
  }
  const decoded = safeDecode(segment).toLowerCase();
  if (
    decoded.includes("..") ||
    decoded.includes("/") ||
    decoded.includes("%2f") ||
    decoded.includes("%2e") ||
    /[\r\n]/.test(decoded)
  ) {
    throw new UnsafeInputError(`Refusing path traversal in parameter ${sanitizeText(field)}`, field);
  }
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Replaces anything shaped like a credential (AWS access key, bearer token or
 * a `sessionToken=...` style assignment) with {@link REDACTED} so error
 * messages and logs never carry a live token.
 */
export function sanitizeText(text: string): string {
  return text
    .replace(/AKIA[0-9A-Z]{12,}/g, REDACTED)
    .replace(/ASIA[0-9A-Z]{12,}/g, REDACTED)
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, `Bearer ${REDACTED}`)
    .replace(
      /\b(?:sessionToken|SessionToken|secretAccessKey|SecretAccessKey|accessKeyId|AccessKeyId)["']?\s*[:=]\s*["']?[^"'\s,}]+/g,
      (match) => {
        const at = match.search(/[:=]/);
        return at < 0 ? REDACTED : `${match.slice(0, at)}${match.slice(at, at + 1)}${REDACTED}`;
      }
    );
}

/** Builds a redacted error message for a failed HTTP call. */
export function describeFailure(operationId: string, status: number, detail?: string): string {
  const base = `HTTP ${status} for ${sanitizeText(operationId)}`;
  return detail === undefined ? base : `${base}: ${sanitizeText(detail)}`;
}
