/**
 * Hostile-input hardening shared by the SDK client, the MCP server and the
 * OAuth token provider.
 *
 * Covers origin pinning (SSRF), path-segment and header validation, prototype
 * pollution filtering, JSON resource limits (depth/size) and credential
 * redaction for error messages.
 */

const MAX_SEGMENT_LENGTH = 512;
const MAX_HEADER_LENGTH = 2048;
const MAX_JSON_DEPTH = 24;
const MAX_JSON_NODES = 5000;
const MAX_JSON_KEYS = 256;
const MAX_JSON_KEY_LENGTH = 256;
const MAX_JSON_STRING = 4096;
const MAX_MESSAGE = 600;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CONTROL_CHARS_ALL = /[\u0000-\u001f\u007f]/g;
const CRLF = /[\r\n]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const API_VERSION = /^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-[a-z0-9]+)?$/i;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const AUTH_SCHEME = /\b(Bearer|Basic|Digest|Negotiate)\s+[A-Za-z0-9._~+/=-]{4,}/gi;
const JWT = /\beyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\b/g;
const SECRET_QUERY = /\b(access_token|refresh_token|id_token|client_secret|password|sig|code)=([^&\s"']+)/gi;

function decodeOnce(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

/** Replace control characters so hostile input cannot inject into a message. */
export function printable(raw: string): string {
  return raw.replace(CONTROL_CHARS_ALL, "?").slice(0, MAX_MESSAGE);
}

/**
 * Validate a single path segment and return its wire encoding.
 *
 * The value is rejected when it (or any of its up to three decoded layers)
 * contains a dot-dot sequence, a slash, a backslash or a control character, so
 * `../`, `%2e%2e%2f`, `..%5c` and CRLF payloads can never reshape the URL.
 */
export function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_SEGMENT_LENGTH) {
    throw new Error("Path parameter too long");
  }
  let probe = raw;
  for (let round = 0; round < 3; round += 1) {
    if (
      probe.includes("..") ||
      probe.includes("/") ||
      probe.includes("\\") ||
      CONTROL_CHARS.test(probe)
    ) {
      throw new Error(`Unsafe path parameter: ${printable(raw)}`);
    }
    const next = decodeOnce(probe);
    if (next === probe) {
      break;
    }
    probe = next;
  }
  return encodeURIComponent(raw);
}

/** Parse and validate the configured ARM endpoint. */
export function parseBaseUrl(raw: string): URL {
  if (CONTROL_CHARS.test(raw)) {
    throw new Error("Invalid control character in base URL");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/** Pin a resolved URL to the configured origin and base path (SSRF guard). */
export function pinToOrigin(candidate: URL, base: URL): URL {
  if (candidate.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (candidate.username.length > 0 || candidate.password.length > 0) {
    throw new Error("URL must not embed credentials");
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  if (basePath.length > 0 && candidate.pathname !== basePath && !candidate.pathname.startsWith(`${basePath}/`)) {
    throw new Error("URL escaped the configured base path (SSRF blocked)");
  }
  return candidate;
}

/** Validate the `api-version` query value. */
export function assertApiVersion(value: string): string {
  if (!API_VERSION.test(value)) {
    throw new Error(`Invalid api-version: ${printable(value)}`);
  }
  return value;
}

/** Validate an HTTP header name. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${printable(name)}`);
  }
  return name;
}

/** Validate an HTTP header value (CRLF and control characters are rejected). */
export function assertHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error("Header value too long");
  }
  return value;
}

/**
 * Reject prototype-pollution keys and JSON payloads that are too deep, too
 * wide or too large to process safely.
 */
export function assertSafeJson(value: unknown): void {
  walkJson(value, 0, { nodes: 0 });
}

function walkJson(value: unknown, depth: number, budget: { nodes: number }): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new Error("JSON payload exceeds the node budget");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload is nested too deeply");
  }
  if (typeof value === "string") {
    if (value.length > MAX_JSON_STRING) {
      throw new Error("JSON string value is too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walkJson(item, depth + 1, budget);
    }
    return;
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_JSON_KEYS) {
    throw new Error("JSON object has too many keys");
  }
  for (const [key, child] of entries) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden JSON key: ${printable(key)}`);
    }
    if (key.length > MAX_JSON_KEY_LENGTH) {
      throw new Error("JSON key is too long");
    }
    walkJson(child, depth + 1, budget);
  }
}

/** Deep copy of a parsed payload with prototype-pollution keys dropped. */
export function sanitizeJson<T>(value: T): T {
  return cloneJson(value, 0) as T;
}

function cloneJson(value: unknown, depth: number): unknown {
  if (depth > MAX_JSON_DEPTH) {
    return null;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneJson(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = cloneJson(child, depth + 1);
    }
    return out;
  }
  return value;
}

/** Remove credential-looking fragments from a message. */
export function redact(text: string): string {
  let out = text.replace(AUTH_SCHEME, (_match, scheme: string) => `${scheme} [REDACTED]`);
  out = out.replace(JWT, "[REDACTED]");
  out = out.replace(SECRET_QUERY, (_match, key: string) => `${key}=[REDACTED]`);
  return out;
}

/** Redact a known secret value plus any credential-looking fragment. */
export function redactWith(text: string, secret: string | undefined): string {
  let out = text;
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[REDACTED]");
  }
  return redact(out);
}

/** Scrub an error message in place, preserving the original error type. */
export function scrubError<E>(error: E, secret?: string): E {
  if (error instanceof Error) {
    error.message = redactWith(error.message, secret);
  }
  return error;
}

/** Reason a path segment is rejected, or null when it is safe. */
export function segmentSafetyError(value: string): string | null {
  try {
    encodePathSegment(value);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Unsafe path parameter";
  }
}

/** Reason a JSON payload is rejected, or null when it is safe. */
export function jsonSafetyError(value: unknown): string | null {
  try {
    assertSafeJson(value);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : "Unsafe JSON payload";
  }
}
