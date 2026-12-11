/**
 * Shared hardening helpers for the Azure Network Watcher SDK and MCP server.
 *
 * They defend against SSRF origin overrides, path traversal, prototype
 * pollution, CRLF header injection, oversized payloads and secret leakage in
 * error messages.
 */

const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted length of a single path/query segment. */
export const MAX_PATH_SEGMENT_LENGTH = 512;

/** Maximum accepted header value length. */
export const MAX_HEADER_VALUE_LENGTH = 8192;

/** Maximum nesting depth accepted in request bodies. */
export const MAX_JSON_DEPTH = 32;

/** Maximum nesting depth accepted in responses. */
export const MAX_RESPONSE_DEPTH = 64;

const HEADER_NAME_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

/** Allocation-free scan for CRLF/control characters. */
function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code < 0x20 || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/** True when a key could mutate an object prototype when merged downstream. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/** Validate an HTTP header name (RFC 7230 token). */
export function assertHeaderName(name: string): string {
  if (name.length === 0 || name.length > 128 || !HEADER_NAME_RE.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Reject CRLF/control characters and oversized header values. */
export function sanitizeHeaderValue(value: string, label: string): string {
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error(`Header value too long: ${label}`);
  }
  if (hasControlChars(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${label}`);
  }
  return value;
}

/**
 * Validate an API root URL: it must parse, must not embed credentials and must
 * not carry a query or fragment. The scheme itself is enforced when a request
 * URL is built (see `OrchidClient.buildUrl`), so a non-HTTP root is rejected
 * before any request is dispatched.
 */
export function validateBaseUrl(base: string): URL {
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

function decodeRepeated(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      break;
    }
    if (next === current) {
      break;
    }
    current = next;
  }
  return current;
}

/**
 * Encode a single path parameter, rejecting traversal sequences
 * (`..`, `/`, `\`) even when they are percent-encoded or double-encoded.
 */
export function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (value.indexOf("%") < 0) {
    if (value.includes("..") || value.includes("/") || value.includes("\\") || hasControlChars(value)) {
      throw new Error(`Invalid path parameter: ${label}`);
    }
    return encodeURIComponent(value);
  }
  const decoded = decodeRepeated(value);
  if (decoded.includes("..") || decoded.includes("/") || decoded.includes("\\") || hasControlChars(decoded)) {
    throw new Error(`Invalid path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a query string key/value pair before it reaches the URL. */
export function assertQueryEntry(key: string, value: string): void {
  if (key.length === 0 || key.length > 128 || isDangerousKey(key) || hasControlChars(key)) {
    throw new Error("Invalid query parameter name");
  }
  if (value.length > 2048 || hasControlChars(value)) {
    throw new Error(`Invalid query parameter value: ${key}`);
  }
}

/**
 * Walk a request payload and reject prototype-polluting keys or absurd nesting
 * before it is serialized and sent to the service.
 */
export function assertSafePayload(value: unknown, label: string, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error(`Payload nesting too deep: ${label}`);
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > 1024) {
      throw new Error(`Payload array too large: ${label}`);
    }
    for (const item of value) {
      assertSafePayload(item, label, depth + 1);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (isDangerousKey(key)) {
      throw new Error(`Prototype pollution key rejected in ${label}: ${key}`);
    }
    assertSafePayload(record[key], label, depth + 1);
  }
}

const DANGEROUS_KEY_RE = /^(?:__proto__|constructor|prototype)$/;

/** Depth-check and strip prototype keys in a single pass (no reviver). */
function sanitizeParsed(value: unknown, depth: number): unknown {
  if (depth > MAX_RESPONSE_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) {
      value[i] = sanitizeParsed(value[i], depth + 1);
    }
    return value;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (DANGEROUS_KEY_RE.test(key)) {
      delete record[key];
      continue;
    }
    record[key] = sanitizeParsed(record[key], depth + 1);
  }
  return record;
}

/** Parse JSON while dropping `__proto__`/`constructor`/`prototype` keys. */
export function parseJsonSafely(text: string): unknown {
  const parsed: unknown = JSON.parse(text);
  return sanitizeParsed(parsed, 0);
}

/** Replace a secret (access token) inside free-form text. */
export function redactSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return text;
  }
  return text.split(secret).join("[redacted]");
}

/** Deeply redact a secret from a parsed response body. */
export function redactValue(value: unknown, secret: string | undefined, depth = 0): unknown {
  if (secret === undefined || secret.length < 4 || depth > MAX_JSON_DEPTH) {
    return value;
  }
  if (typeof value === "string") {
    return value.includes(secret) ? redactSecret(value, secret) : value;
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    let out: unknown[] | undefined;
    for (let i = 0; i < value.length; i += 1) {
      const item = value[i];
      const next = redactValue(item, secret, depth + 1);
      if (next !== item && out === undefined) {
        out = value.slice(0, i);
      }
      if (out !== undefined) {
        out.push(next);
      }
    }
    return out ?? value;
  }
  const record = value as Record<string, unknown>;
  let copy: Record<string, unknown> | undefined;
  for (const key of Object.keys(record)) {
    if (isDangerousKey(key)) {
      if (copy === undefined) {
        copy = { ...record };
        delete copy[key];
      } else {
        delete copy[key];
      }
      continue;
    }
    const child = record[key];
    const next = redactValue(child, secret, depth + 1);
    if (next !== child) {
      if (copy === undefined) {
        copy = { ...record };
      }
      copy[key] = next;
    }
  }
  return copy ?? record;
}
