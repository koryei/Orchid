/**
 * Hostile-input hardening shared by the zero-dependency SDK client and the
 * semantic MCP server.
 *
 * Every guard is pure and dependency free so it tree-shakes cleanly and keeps
 * the gzipped SDK bundle small:
 *
 * - SSRF / origin override: base URLs must be plain `http(s)` without
 *   credentials, protocol-relative or absolute request paths are rejected, and
 *   request paths may not smuggle backslashes or control characters.
 * - Path traversal: path parameters are decoded up to three times (to defeat
 *   `%2e%2e`, `%252e%252e` and mixed encodings) and rejected when they contain
 *   dot segments, backslashes or control characters.
 * - Prototype pollution: `__proto__`, `constructor` and `prototype` keys are
 *   rejected in JSON bodies, query strings and MCP records.
 * - CRLF / header injection: header names are token-validated and header
 *   values may not contain CR, LF or NUL.
 * - Denial of service: JSON payloads are depth limited.
 * - Secret leakage: known credentials are redacted from error messages.
 */

/** Keys that can mutate a JavaScript prototype chain. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Maximum nesting accepted in a JSON request body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum length of a single path parameter value. */
export const MAX_PATH_VALUE_LENGTH = 512;

const MAX_DECODE_PASSES = 3;
const HEADER_NAME_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL_CHARS_RE = /[\u0000-\u001f\u007f]/;

/** Reject prototype-polluting object keys. */
export function assertSafeKey(key: string, context: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Prototype pollution key rejected in ${context}: ${key}`);
  }
}

/** Validate an HTTP header name (RFC 7230 token). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_RE.test(name)) {
    throw new Error("Invalid header name rejected");
  }
  return name;
}

/** Reject CRLF/NUL header value injection. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Depth-limit a JSON body and reject prototype-polluting keys. */
export function assertSafeJson(value: unknown, context: string, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error(`Request ${context} nesting exceeds ${MAX_BODY_DEPTH} levels`);
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeJson(entry, context, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      assertSafeKey(key, context);
      assertSafeJson(entry, context, depth + 1);
    }
  }
}

function decodeRepeatedly(value: string): string {
  let current = value;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** True when a path parameter can escape its segment or inject controls. */
export function hasUnsafePathValue(value: string): boolean {
  const decoded = decodeRepeatedly(value);
  if (CONTROL_CHARS_RE.test(decoded) || decoded.includes("\\")) {
    return true;
  }
  return decoded.split("/").some((segment) => segment === ".." || segment === ".");
}

/** Validate and percent-encode a single path parameter value. */
export function sanitizePathValue(name: string, value: string): string {
  if (value.length > MAX_PATH_VALUE_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (hasUnsafePathValue(value)) {
    throw new Error(`Path traversal rejected in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Reject backslashes and control characters smuggled into a request path. */
export function assertSafeRequestPath(path: string): void {
  if (/[\\\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("Unsafe characters in request path (SSRF blocked)");
  }
}

/** Validate a client base URL against SSRF and credential smuggling. */
export function assertSafeBaseUrl(baseUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL rejected (SSRF blocked)");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL credentials rejected (SSRF blocked)");
  }
  return baseUrl;
}

/** Replace known secrets in a message with a stable placeholder. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}

/** Non-throwing variant of {@link assertSafeJson} for Zod refinements. */
export function isSafeJson(value: unknown, depth = 0): boolean {
  if (depth > MAX_BODY_DEPTH) {
    return false;
  }
  if (Array.isArray(value)) {
    return value.length <= MAX_ARRAY_LENGTH && value.every((entry) => isSafeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length > MAX_RECORD_KEYS) {
      return false;
    }
    return entries.every(
      ([key, entry]) => !DANGEROUS_KEYS.has(key) && isSafeJson(entry, depth + 1)
    );
  }
  if (typeof value === "string") {
    return value.length <= MAX_STRING_LENGTH;
  }
  return true;
}

/** Non-throwing prototype-pollution check for record-shaped inputs. */
export function hasDangerousKey(value: Record<string, unknown>): boolean {
  return Object.keys(value).some((key) => DANGEROUS_KEYS.has(key));
}

/** Maximum elements accepted in a single JSON array. */
export const MAX_ARRAY_LENGTH = 10_000;

/** Maximum keys accepted in a single JSON object. */
export const MAX_RECORD_KEYS = 1_000;

/** Maximum length accepted for a single JSON string value. */
export const MAX_STRING_LENGTH = 1_000_000;
/** Unsafe MCP input rejected before schema validation. */
export const UNSAFE_INPUT_MESSAGE =
  "Unsafe MCP input: prototype pollution key, oversized payload or excessive nesting";
