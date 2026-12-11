/**
 * Hostile-input hardening shared by the SDK transport and the MCP server.
 *
 * Every argument is treated as attacker controlled: URL templates are checked
 * for origin overrides and traversal, header values for CRLF smuggling, JSON
 * payloads for prototype-pollution keys and runaway nesting, and anything that
 * can reach an error message is scrubbed of credentials.
 */
import {
  UnsafeInputError,
  assertBoundedValue,
  assertSafeHeader,
  redactBody,
  redactSecrets,
} from "@factory/core";

export { UnsafeInputError, createTokenRefresher } from "@factory/core";
export type { TokenRefresher } from "@factory/core";

/** Keys that can rewrite an object prototype when merged or spread. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Percent-encoded separators and dots used to bypass naive traversal checks. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Control characters that would terminate a header or path segment. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Rejects path parameters that could escape their segment: traversal dots,
 * encoded or literal separators, control characters, and oversized values.
 *
 * @throws UnsafeInputError for a hostile segment.
 */
export function assertSafePathParam(name: string, value: string): string {
  const raw = String(value);
  const hostile =
    raw.length === 0 ||
    raw.length > 512 ||
    raw === "." ||
    raw.includes("..") ||
    raw.includes("/") ||
    raw.includes("\\") ||
    ENCODED_TRAVERSAL.test(raw) ||
    CONTROL_CHARS.test(raw);
  if (hostile) {
    throw new UnsafeInputError(`Path traversal segment rejected: ${name}`);
  }
  return raw;
}

/**
 * Collects the string path parameters of an operation argument object,
 * dropping undefined values so optional parameters stay optional.
 */
export function pathParamsOf(params: object): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(params)) {
    if (typeof value === "string") {
      out[name] = value;
    } else if (typeof value === "number" || typeof value === "boolean") {
      out[name] = String(value);
    }
  }
  return out;
}

/**
 * Validates an API root: only http(s), and no embedded credentials that would
 * silently redirect authenticated traffic to a foreign host.
 *
 * @throws UnsafeInputError for a hostile base URL.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new UnsafeInputError("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new UnsafeInputError(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new UnsafeInputError("Base URL must not embed credentials");
  }
  return url;
}

/** Rejects CRLF/NUL smuggling in every configured header pair. */
export function assertSafeHeaders(headers: Readonly<Record<string, string>> | undefined): void {
  for (const [name, value] of Object.entries(headers ?? {})) {
    assertSafeHeader(name, value);
  }
}

/** Rejects a bearer token that would split the Authorization header. */
export function assertSafeToken(token: string): void {
  assertSafeHeader("authorization", `Bearer ${token}`);
}

/** Rejects prototype-polluting keys and CRLF in query parameters. */
export function assertSafeQuery(query: Readonly<Record<string, unknown>> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new UnsafeInputError(`Forbidden query parameter: ${key}`);
    }
    const text = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
    assertSafeHeader(key, text);
  }
}

/**
 * Bounds a JSON request body before it is serialised or parsed by Zod: rejects
 * `__proto__`/`constructor`/`prototype` keys, deep nesting, huge strings and
 * runaway node counts (denial of service through oversized payloads).
 *
 * @throws UnsafeInputError for a hostile body.
 */
export function assertSafeBody(body: unknown): void {
  if (body !== undefined) {
    assertBoundedValue(body);
  }
}

/**
 * Parses untrusted JSON text with the same bounds as {@link assertSafeBody},
 * so a hostile document is rejected before any consumer walks it.
 *
 * @throws UnsafeInputError for a hostile document.
 */
export function parseSafeJson(text: string): unknown {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new UnsafeInputError("Malformed JSON payload");
  }
  assertBoundedValue(parsed);
  return parsed;
}

/**
 * Deep-copies `value` while dropping prototype-polluting keys, so sanitised
 * input can be handed to a Zod schema without touching `Object.prototype`.
 */
export function sanitizeRecord(value: unknown, depth = 0): unknown {
  if (depth > 16) {
    throw new UnsafeInputError("Input exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeRecord(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeRecord(child, depth + 1);
    }
    return out;
  }
  return value;
}

/** Scrubs credential-shaped substrings and known secrets from free-form text. */
export function redactText(text: string, secrets: readonly (string | undefined)[] = []): string {
  let out = redactSecrets(text);
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Scrubs a structured value (error body) of credential-shaped keys and secrets. */
export function redactValue(value: unknown, secrets: readonly (string | undefined)[] = []): unknown {
  const scrubbed = redactBody(value);
  if (typeof scrubbed === "string") {
    return redactText(scrubbed, secrets);
  }
  if (Array.isArray(scrubbed)) {
    return scrubbed.map((item) => redactValue(item, secrets));
  }
  if (scrubbed !== null && typeof scrubbed === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(scrubbed)) {
      out[key] = FORBIDDEN_KEYS.has(key) ? "[REDACTED]" : redactValue(item, secrets);
    }
    return out;
  }
  return scrubbed;
}
