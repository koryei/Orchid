/**
 * Shared hardening helpers used by the SDK client and the MCP server:
 * header/path sanitising, prototype-pollution defence, payload limits and
 * secret redaction for error messages.
 */

/** Keys that can mutate an object prototype when merged or assigned. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for JSON payloads. */
export const MAX_PAYLOAD_DEPTH = 8;
/** Maximum number of entries accepted per object or array. */
export const MAX_PAYLOAD_KEYS = 128;
/** Maximum length accepted for a single string value. */
export const MAX_STRING_LENGTH = 4096;
/** Maximum length accepted for a path parameter. */
export const MAX_PATH_LENGTH = 512;

const CONTROL = /[\u0000-\u001f\u007f]/;
const SLASHES = /[/\\]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const PERCENT = /%[0-9a-f]{2}/i;

/** True when `key` is a prototype-mutating property name. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Reject CRLF and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Validate and percent-encode one path parameter. Slashes, dot segments,
 * encoded separators, control characters and absolute URIs are refused so a
 * parameter can never escape its segment.
 */
export function sanitizePathValue(name: string, raw: string | number): string {
  const text = String(raw);
  if (text.length === 0) {
    throw new Error(`Missing path parameter "${name}"`);
  }
  if (text.length > MAX_PATH_LENGTH) {
    throw new Error(`Path parameter "${name}" is too long`);
  }
  if (CONTROL.test(text)) {
    throw new Error(`Invalid control character in path parameter "${name}"`);
  }
  if (SLASHES.test(text)) {
    throw new Error(`Unsafe path parameter "${name}"`);
  }
  let decoded = text;
  for (let pass = 0; pass < 2 && PERCENT.test(decoded); pass += 1) {
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      throw new Error(`Invalid encoding in path parameter "${name}"`);
    }
  }
  if (SLASHES.test(decoded) || decoded.includes("..") || CONTROL.test(decoded) || SCHEME.test(decoded)) {
    throw new Error(`Unsafe path parameter "${name}"`);
  }
  return encodeURIComponent(text);
}

/** Reject control characters in a query-string value. */
export function sanitizeQueryValue(name: string, value: string): string {
  if (CONTROL.test(value)) {
    throw new Error(`Invalid control character in query parameter "${name}"`);
  }
  if (value.length > MAX_STRING_LENGTH) {
    throw new Error(`Query parameter "${name}" is too long`);
  }
  return value;
}

/**
 * Deep-copy a JSON payload while dropping prototype-mutating keys and
 * enforcing depth, width and string-length limits.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Payload string too long");
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_PAYLOAD_KEYS) {
      throw new Error("Payload array too long");
    }
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_PAYLOAD_KEYS) {
      throw new Error("Payload object has too many keys");
    }
    const out: Record<string, unknown> = {};
    for (const [key, item] of entries) {
      if (isDangerousKey(key)) continue;
      out[key] = sanitizeJson(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Non-throwing companion of {@link sanitizeJson} for schema refinements. */
export function isSafePayload(value: unknown, depth = 0): boolean {
  if (depth > MAX_PAYLOAD_DEPTH) return false;
  if (typeof value === "string") return value.length <= MAX_STRING_LENGTH;
  if (Array.isArray(value)) {
    return value.length <= MAX_PAYLOAD_KEYS && value.every((item) => isSafePayload(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    return (
      entries.length <= MAX_PAYLOAD_KEYS &&
      entries.every(([key, item]) => !isDangerousKey(key) && isSafePayload(item, depth + 1))
    );
  }
  return true;
}

const REDACTED = "[REDACTED]";
const SECRET_KEY =
  /^(?:authorization|cookie|set-cookie|x-csrf-token|access[_-]?token|refresh[_-]?token|id[_-]?token|token|password|passwd|secret|client[_-]?secret|api[_-]?key)$/i;
const AUTH_SCHEME = /\b(Bearer|Basic|Token|ApiKey)\s+[A-Za-z0-9._~+/=-]{4,}/gi;
const KEY_VALUE =
  /((?:access|refresh|id)?[_-]?token|password|secret|api[_-]?key|authorization)("?\s*[:=]\s*"?)([^"\s,;}]{3,})/gi;

/** Mask credentials that leaked into a free-form message. */
export function redactText(text: string): string {
  return text.replace(AUTH_SCHEME, `$1 ${REDACTED}`).replace(KEY_VALUE, `$1$2${REDACTED}`);
}

/** Mask credential-bearing values inside a structured error payload. */
export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) return REDACTED;
  if (typeof value === "string") return redactText(value);
  if (Array.isArray(value)) return value.map((item) => redactValue(item, depth + 1));
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isDangerousKey(key)) continue;
      out[key] = SECRET_KEY.test(key) ? REDACTED : redactValue(item, depth + 1);
    }
    return out;
  }
  return value;
}
