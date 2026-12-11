/**
 * Hostile-input hardening for the VTEX Marketplace SDK and MCP server.
 *
 * Every helper is pure and throws on hostile input, so the same checks protect
 * the URL builder, the header writer, JSON bodies and the Zod MCP schemas.
 */

/** Maximum accepted length of a path parameter or query value. */
export const MAX_PARAM_LENGTH = 1024;
/** Deepest JSON structure accepted as a request body. */
export const MAX_DEPTH = 32;
/** Largest request body accepted, in characters. */
export const MAX_BODY_LENGTH = 262_144;
/** Placeholder left behind when a secret is redacted. */
export const REDACTED = "[REDACTED]";

/** Property names that would rewrite an object prototype. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
/**
 * Characters that split a URL path or escape it.
 *
 * A plain slash is allowed: callers always pass path parameters through
 * `encodeURIComponent`, which turns it into `%2F`. A raw percent sign is not
 * allowed, so a caller can never smuggle an already encoded sequence.
 */
const PATH_META = /[\\?#%\u0000-\u001f\u007f]/;

/**
 * Validate one path parameter value.
 *
 * Rejects traversal (`..`, `%2e%2e`), pre-encoded slashes, backslashes,
 * query/fragment delimiters, control characters, absolute references and
 * over-long values. Returns the value that is safe to `encodeURIComponent`.
 */
export function assertSafePathParam(name: string, value: string | number): string {
  const text = String(value);
  if (text.length === 0 || text.length > MAX_PARAM_LENGTH) {
    throw new Error(`Invalid path parameter ${name}: length must be 1..${MAX_PARAM_LENGTH}`);
  }
  if (text.includes("%")) {
    throw new Error(`Unsafe path parameter ${name}: pre-encoded value rejected`);
  }
  if (PATH_META.test(text) || text.includes("..")) {
    throw new Error(`Unsafe path parameter ${name}`);
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(text) || text.startsWith("//")) {
    throw new Error(`Unsafe path parameter ${name}: absolute reference rejected`);
  }
  return text;
}

/** Validate a complete path template against traversal and protocol smuggling. */
export function assertSafePath(pathTemplate: string): string {
  if (!pathTemplate.startsWith("/") || pathTemplate.startsWith("//")) {
    throw new Error("Unsafe path template rejected");
  }
  if (pathTemplate.includes("\\") || pathTemplate.includes("..")) {
    throw new Error("Unsafe path template rejected");
  }
  if (/%2e|%2f|%5c|%00/i.test(pathTemplate)) {
    throw new Error("Unsafe encoded sequence in path template rejected");
  }
  return pathTemplate;
}

/**
 * Reject origin override attempts before a URL is built.
 *
 * User controlled account/environment segments must not move the request to
 * another host (`https://evil.test`), inject credentials (`user@host`) or open
 * a scheme-relative URL.
 */
export function assertSafeHostSegment(name: string, value: string): string {
  if (value.length === 0 || value.length > 253) {
    throw new Error(`Invalid ${name}: length must be 1..253`);
  }
  if (/[^A-Za-z0-9._-]/.test(value)) {
    throw new Error(`Invalid ${name}: only letters, digits, dot, dash and underscore are allowed`);
  }
  if (value.startsWith(".") || value.endsWith(".") || value.includes("..")) {
    throw new Error(`Invalid ${name}: empty label rejected`);
  }
  return value;
}

/** Parse a base URL, rejecting non-HTTP(S) schemes and embedded credentials. */
export function parseBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.hostname === "") {
    throw new Error("Invalid base URL host");
  }
  return url;
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0001-\u0008\u000b-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Replace every secret occurrence inside a message with {@link REDACTED}.
 *
 * Used before an error message or MCP tool result can be surfaced.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret && secret.length > 0) {
      out = out.split(secret).join(REDACTED);
      const encodedSecret = encodeURIComponent(secret);
      if (encodedSecret !== secret) {
        out = out.split(encodedSecret).join(REDACTED);
      }
    }
  }
  return out;
}

/** Throwing form used by the SDK for prototype pollution defence. */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error(`JSON payload too deeply nested (max ${MAX_DEPTH})`);
  }
  if (value === null || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const entry of value) assertSafeJson(entry, depth + 1);
    return;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Unsafe JSON key rejected: ${key}`);
    }
    assertSafeJson((value as Record<string, unknown>)[key], depth + 1);
  }
}

/** True when `value` is a plain object carrying no forbidden keys. */
export function isCleanObject(value: unknown): boolean {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  try {
    assertSafeJson(value);
    return true;
  } catch {
    return false;
  }
}

/** Serialize a request body after hardening it against pollution and DoS. */
export function safeStringifyBody(body: unknown): string {
  assertSafeJson(body);
  const text = JSON.stringify(body);
  if (text.length > MAX_BODY_LENGTH) {
    throw new Error(`Request body too large (max ${MAX_BODY_LENGTH} characters)`);
  }
  return text;
}

/**
 * Copy `source` into a fresh object with a null prototype, dropping anything
 * that could pollute `Object.prototype`.
 */
export function safeMerge(source: Record<string, unknown>): Record<string, unknown> {
  const target: Record<string, unknown> = Object.create(null);
  for (const [key, value] of Object.entries(source)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    target[key] = value;
  }
  return target;
}

/** Read an own property, ignoring anything inherited from a polluted prototype. */
export function ownValue(source: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(source, key) ? source[key] : undefined;
}

/** Escape the regex metacharacters of a literal string. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Eagerly reject credentials embedded in a base URL.
 *
 * The full scheme/host check happens lazily in `OrchidClient.buildUrl`, so
 * this stays cheap enough to run from a constructor.
 */
export function assertNoCredentials(raw: string): void {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
}
