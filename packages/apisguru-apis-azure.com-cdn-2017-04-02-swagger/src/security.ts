/**
 * Hostile-input hardening shared by the Azure CDN SDK and its MCP server.
 *
 * Every helper here treats caller input as an attacker payload:
 *
 * - `assertSafeBase` blocks SSRF through credential-bearing or non-HTTP roots.
 * - `encodePathValue` keeps a path parameter inside exactly one URL segment.
 * - `ownValue` refuses prototype-chain lookups (prototype pollution).
 * - `assertHeaderName` / `assertHeaderValue` stop CRLF header injection.
 * - `safeJsonParse` / `safeJsonStringify` reject pollution keys, oversized
 *   payloads and deep-nesting denial of service.
 * - `redactText` / `redactValue` keep bearer tokens out of logs and errors.
 */

const MAX_DEPTH = 24;
const MAX_NODES = 20_000;
const MAX_TEXT = 1_048_576;
const MAX_PATH_VALUE = 1_024;
const MAX_HEADER = 8_192;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const BEARER = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const SECRET_HEX = /\b[0-9a-f]{32,}\b/gi;
const REDACTED = "[redacted]";
const LITERAL_DOTS = "%2E%2E%2E";

/** True when `key` is a prototype-pollution sink. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Reject base URLs that could redirect requests to another origin.
 *
 * A URL such as `https://management.azure.com@evil.example` looks like the
 * Azure endpoint to a human but actually points at `evil.example`, so any
 * credential component (or a non-HTTP scheme) is refused outright.
 */
export function assertSafeBase(url: URL): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("SSRF blocked: credentials in base URL");
  }
  if (url.hostname === "" || CONTROL.test(url.hostname)) {
    throw new Error("SSRF blocked: invalid host");
  }
}

/**
 * Percent-encode one path parameter so it can never escape its segment.
 *
 * Two parser behaviours are neutralised here:
 *
 * 1. `encodeURIComponent` leaves `.` untouched, and the URL parser treats a
 *    segment of `..`, `.%2e`, `%2e.` or `%2e%2e` as a relative reference that
 *    deletes the previous segment. A dot-only value is therefore replaced by a
 *    literal `...` segment, which the parser keeps verbatim.
 * 2. Already-encoded input such as `..%2f..%2fadmin` is encoded again, so the
 *    slash can never become a real path separator.
 */
export function encodePathValue(name: string, value: string): string {
  if (value.length > MAX_PATH_VALUE) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (/^\.+$/.test(value)) {
    return LITERAL_DOTS;
  }
  return encodeURIComponent(value);
}

/** Own-property lookup: inherited (polluted) values are never used. */
export function ownValue(values: Readonly<Record<string, string | undefined>>, key: string): string | undefined {
  return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : undefined;
}

/** Validate an outgoing header name. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate an outgoing header value (no CRLF / control characters). */
export function assertHeaderValue(value: string): string {
  if (value.length > MAX_HEADER) {
    throw new Error("Invalid header value: too long");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function walk(value: unknown, depth: number, budget: { nodes: number }): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload too deeply nested");
  }
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("Payload too large");
  }
  if (typeof value === "string") {
    if (value.length > MAX_TEXT) {
      throw new Error("Payload too large");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, depth + 1, budget);
    }
    return;
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (isDangerousKey(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    walk((value as Record<string, unknown>)[key], depth + 1, budget);
  }
}

/** Scan a payload for pollution keys, excessive depth or excessive size. */
export function assertSafePayload(value: unknown): unknown {
  walk(value, 0, { nodes: MAX_NODES });
  return value;
}

/** `JSON.parse` that refuses pollution keys and nesting bombs. */
export function safeJsonParse(text: string): unknown {
  if (text.length > MAX_TEXT) {
    throw new Error("Payload too large");
  }
  return assertSafePayload(JSON.parse(text) as unknown);
}

/** `JSON.stringify` that refuses pollution keys and nesting bombs. */
export function safeJsonStringify(value: unknown): string {
  assertSafePayload(value);
  const text = JSON.stringify(value);
  if (text === undefined) {
    return "undefined";
  }
  if (text.length > MAX_TEXT) {
    throw new Error("Payload too large");
  }
  return text;
}

/** Best-effort read of a cached token without widening `TokenProvider`. */
export function cachedToken(provider: unknown): string | undefined {
  if (provider !== null && typeof provider === "object") {
    const value = (provider as { currentToken?: unknown }).currentToken;
    if (typeof value === "string") {
      return value;
    }
  }
  return undefined;
}

/** Replace every known secret plus bearer-shaped text with a placeholder. */
export function redactText(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length > 3) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out.replace(BEARER, `$1 ${REDACTED}`).replace(SECRET_HEX, REDACTED);
}

/** Deep-redact secrets out of a JSON value before it is logged or returned. */
export function redactValue(value: unknown, secrets: readonly string[] = []): unknown {
  if (typeof value === "string") {
    return redactText(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secrets));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (isDangerousKey(key)) {
        continue;
      }
      out[key] = redactValue((value as Record<string, unknown>)[key], secrets);
    }
    return out;
  }
  return value;
}
