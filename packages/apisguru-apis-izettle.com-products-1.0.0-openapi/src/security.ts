/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws a short,
 * payload-free error: attacker-controlled text is never echoed back.
 */

/** Maximum object nesting accepted from untrusted input. */
export const MAX_INPUT_DEPTH = 32;
/** Maximum number of values accepted in one untrusted payload. */
export const MAX_INPUT_NODES = 20_000;
/** Maximum length of a single untrusted string. */
export const MAX_INPUT_STRING = 100_000;
/** Maximum length of one path parameter (UUIDs are 36 characters). */
export const MAX_PATH_PARAM = 256;

const POLLUTION_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const UNSAFE_PATH = /[%\\/]|\.\./;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

/**
 * Parse and vet a caller-supplied API root.
 *
 * Rejects control characters, whitespace, non-HTTP(S) schemes and embedded
 * credentials (the `https://user:pass@host` origin-override trick).
 */
export function parseBaseUrl(raw: string): URL {
  if (CONTROL_CHARS.test(raw) || /\s/.test(raw)) {
    throw new Error("Invalid base URL");
  }
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

/**
 * Neutralise one path parameter.
 *
 * Rejects empty values, dot segments, raw or percent-encoded separators
 * (`/`, `\`, `%2e`, `%2f`, `%5c`, double encoding), NUL/control bytes and
 * over-long values, then percent-encodes what remains.
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new Error("Path parameter too long");
  }
  if (raw === "." || raw === ".." || UNSAFE_PATH.test(raw) || CONTROL_CHARS.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Reject CRLF, NUL and other control bytes in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that would smuggle a second header line. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Walk untrusted data rejecting `__proto__` / `constructor` / `prototype`
 * keys, so a parsed JSON payload can never reach an assignment sink.
 */
export function assertNoPrototypePollution(value: unknown): void {
  const walk = (node: unknown, depth: number): void => {
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting too deep");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      walk(record[key], depth + 1);
    }
  };
  walk(value, 0);
}

/**
 * Bound an untrusted payload before it reaches `JSON.stringify`, a schema or
 * a regular expression: limits depth, node count, string length and rejects
 * prototype-pollution keys.
 */
export function assertSafeInput(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input too large");
    }
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > MAX_INPUT_STRING) {
        throw new Error("Input string too long");
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (POLLUTION_KEYS.has(key)) {
        throw new Error(`Prototype pollution key rejected: ${key}`);
      }
      walk(record[key], depth + 1);
    }
  };
  walk(value, 0);
}

/** Strip bearer credentials and any known secret from a message. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(BEARER, "Bearer [redacted]");
}
