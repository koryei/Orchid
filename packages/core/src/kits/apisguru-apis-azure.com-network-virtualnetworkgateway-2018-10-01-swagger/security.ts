/**
 * Input guards for the Azure Network Management SDK: header, path and query
 * sanitising, payload hardening, secret redaction and origin pinning.
 */

/** Response, request body, depth, node, header, path and query caps. */
const MAX_RESP = 16 * 1024 * 1024;
const MAX_REQ = 4 * 1024 * 1024;
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_HEADER = 8 * 1024;
const MAX_PATH = 512;
const MAX_QUERY = 2_048;

/** Keys that could rewrite an object prototype when merged. */
const BAD_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Control characters (including CR/LF/NUL) are never valid in a header or path. */
export const CTRL = /[\u0000-\u001f\u007f]/;

/** Error raised when caller supplied data fails a safety check. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

const unsafe = (message: string): UnsafeInputError => new UnsafeInputError(message);

/**
 * Redact credentials from a message before it can reach a log or an error.
 * Covers bearer tokens, shared keys and long opaque secret-looking runs.
 */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message.replace(/(Bearer\s+)[^\s"',;]+/gi, "$1[REDACTED]");
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out.replace(/\b[A-Za-z0-9+/_-]{40,}={0,2}\b/g, "[REDACTED]");
}

/** Reject control characters and over-long values in an outgoing header. */
export function sanitizeHeaderValue(value: string, headerName = "header"): string {
  if (CTRL.test(value)) {
    throw unsafe(`Bad ${headerName} value`);
  }
  if (value.length > MAX_HEADER) {
    throw unsafe(`${headerName} too long`);
  }
  return value;
}

/** Validate and percent-encode one path parameter. */
export function sanitizePathParam(value: string | number | boolean, key = "parameter"): string {
  const raw = String(value);
  if (raw.length > MAX_PATH) {
    throw unsafe(`${key} too long`);
  }
  if (CTRL.test(raw) || raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw unsafe(`Unsafe path parameter: ${redactSecrets(raw)}`);
  }
  return encodeURIComponent(raw);
}

/** Validate one query-string value, or drop it when empty. */
export function sanitizeQueryValue(value: string | number | boolean | null | undefined, key: string): string | null {
  if (value === undefined || value === null) {
    return null;
  }
  const raw = String(value);
  if (raw.length > MAX_QUERY) {
    throw unsafe(`Query ${key} too long`);
  }
  if (CTRL.test(raw)) {
    throw unsafe(`Bad query ${key}`);
  }
  return raw;
}

/**
 * Deep-copy a request payload, rejecting prototype-polluting keys, cycles and
 * excessive depth so a hostile payload cannot exhaust the stack.
 */
export function sanitizePayload(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (depth > MAX_DEPTH) {
    throw unsafe("Body too deep");
  }
  if (value === null || typeof value !== "object") {
    if (typeof value === "bigint" || typeof value === "function" || typeof value === "symbol") {
      throw unsafe(`Bad body value: ${typeof value}`);
    }
    return value;
  }
  if (seen.has(value)) {
    throw unsafe("Cyclic body");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    if (value.length > MAX_NODES) {
      throw unsafe("Body array too large");
    }
    return value.map((entry) => sanitizePayload(entry, depth + 1, seen));
  }
  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = Object.create(null);
  const keys = Object.keys(source);
  if (keys.length > MAX_NODES) {
    throw unsafe("Body object too large");
  }
  for (const key of keys) {
    if (BAD_KEYS.includes(key)) {
      throw unsafe(`Bad key: ${key}`);
    }
    if (CTRL.test(key)) {
      throw unsafe("Bad body key");
    }
    out[key] = sanitizePayload(source[key], depth + 1, seen);
  }
  return out;
}

/** Reject non-HTTP(S) roots, embedded credentials and metadata endpoints. */
export function assertSafeBaseUrl(base: URL): void {
  const host = base.hostname.toLowerCase();
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw unsafe(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username || base.password) {
    throw unsafe("Base URL credentials");
  }
  if (
    host === "169.254.169.254" ||
    host === "metadata.google.internal" ||
    host === "100.100.100.200" ||
    host.endsWith(".internal")
  ) {
    throw unsafe(`Blocked host: ${host}`);
  }
}

/** Maximum serialized request body length accepted by the client. */
export const MAX_REQUEST_BYTES = MAX_REQ;

/** Maximum response body length accepted by the client. */
export const MAX_RESPONSE_BYTES = MAX_RESP;

/** Prototype-polluting keys rejected in headers, query maps and bodies. */
export { BAD_KEYS };
