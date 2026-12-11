/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Each helper is a pure function so hostile input can be exercised directly in
 * the red-team regression suite without touching the network. The module has
 * no dependencies, which keeps `src/client.ts` zero-dependency.
 */

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted string or serialised payload, in bytes. */
export const MAX_PAYLOAD_BYTES = 262_144;
/** Deepest accepted input nesting level. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Longest array accepted inside a request payload. */
export const MAX_ARRAY_LENGTH = 10_000;
/** How many schema issues are echoed back to a caller. */
export const MAX_SCHEMA_ERRORS = 8;

/** Truncates attacker controlled text so messages stay bounded. */
export function truncate(value: string, max = 64): string {
  return value.length <= max ? value : `${value.slice(0, max)} [truncated]`;
}

/** Returns true when a key can poison an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Validates an HTTP header name, refusing separators and whitespace. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${truncate(name)}`);
  }
  return name;
}

/** Validates an HTTP header value, refusing CRLF and control characters. */
export function assertHeaderValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid header value for ${truncate(name)}: line breaks are not allowed`);
  }
  return value;
}

/** Validates and sets one header on `headers`. */
export function setHeader(headers: Headers, name: string, value: string): void {
  headers.set(assertHeaderName(name), assertHeaderValue(name, value));
}

const SECRET_PATTERNS: ReadonlyArray<[RegExp, string]> = [
  [/\b(?:AKIA|ASIA|AGPA|AIDA|AROA|ANPA)[0-9A-Z]{12,20}\b/g, "[redacted]"],
  [/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [redacted]"],
  [
    /((?:x-amz-security-token|authorization|proxy-authorization|aws_access_key_id|aws_secret_access_key|aws_session_token|secretaccesskey|sessiontoken|password)["'\s:=]{1,4})[^\s"',;&}]+/gi,
    "$1[redacted]",
  ],
];

/** Removes credential-shaped substrings from text that may be logged. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Builds a safe message from an unknown thrown value. */
export function safeErrorMessage(error: unknown, fallback = "Request failed"): string {
  const raw =
    error instanceof Error ? error.message : typeof error === "string" ? error : fallback;
  const clean = redactSecrets(raw).replace(CONTROL_CHARS, " ").trim();
  return clean.length === 0 ? fallback : truncate(clean, 512);
}

function assertSafeNode(value: unknown, at: string, depth: number): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error(`Refusing deeply nested input at ${at}`);
  }
  if (typeof value === "string") {
    if (value.length > MAX_PAYLOAD_BYTES) {
      throw new Error(`Refusing oversized string at ${at}`);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_ARRAY_LENGTH) {
      throw new Error(`Refusing oversized array at ${at}`);
    }
    for (let i = 0; i < value.length; i += 1) {
      assertSafeNode(value[i], `${at}[${i}]`, depth + 1);
    }
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (isForbiddenKey(key)) {
      throw new Error(`Refusing prototype-polluting key "${key}" at ${at}`);
    }
    assertSafeNode(child, `${at}.${key}`, depth + 1);
  }
}

/**
 * Walks a decoded JSON value, refusing prototype-polluting keys, absurd
 * nesting and oversized payloads before they reach a schema or a request.
 */
export function assertSafeJson(value: unknown, at = "input"): void {
  assertSafeNode(value, at, 0);
}

/** Serialises a payload after it passed {@link assertSafeJson}. */
export function safeJsonStringify(value: unknown): string {
  assertSafeJson(value);
  return JSON.stringify(value) ?? "{}";
}
