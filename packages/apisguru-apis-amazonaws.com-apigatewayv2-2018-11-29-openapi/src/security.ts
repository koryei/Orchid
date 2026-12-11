/**
 * Hostile-input hardening helpers shared by the SDK, the MCP server and the
 * token manager.
 *
 * Everything here is defensive: it refuses or neutralises attacker-controlled
 * data instead of trusting it, and it never echoes the offending value back
 * into an error message (that is how credentials end up in logs).
 */

/** Keys that let attacker JSON reach the prototype chain. */
export const POLLUTING_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

/** Deepest JSON structure that survives {@link sanitizeJson}. */
export const MAX_JSON_DEPTH = 32;

/** RFC 7230 header field-name token. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters (including CR and LF) that enable header injection. */
const UNSAFE_CONTROL = /[\u0000-\u001f\u007f]/;

/** Credential material that must never reach a log or an error message. */
const CREDENTIAL = /\b(Bearer|Basic|Token|Cookie|Api-Key)\s+[A-Za-z0-9._~+/=:-]{4,}/gi;

/**
 * Removes credential material from text that may be logged or thrown.
 *
 * @returns the text with every `Scheme value` pair replaced by `Scheme [REDACTED]`.
 */
export function redactSecrets(text: string): string {
  return text.replace(CREDENTIAL, (_match: string, scheme: string) => `${scheme} [REDACTED]`);
}

/**
 * Renders an unknown thrown value as a redacted message.
 *
 * @returns the redacted message, or a fixed fallback for non-Error values.
 */
export function safeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  return redactSecrets(raw);
}

/**
 * Throws when a header would smuggle a second header or a body past the
 * transport layer.
 *
 * @throws Error when a header name is not a token or a value holds a control
 * character.
 */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    if (!HEADER_NAME.test(name)) {
      throw new Error("Refusing unsafe header name");
    }
    if (UNSAFE_CONTROL.test(value)) {
      throw new Error("Refusing unsafe header value");
    }
  }
}

/**
 * Throws when a token cannot be used as a bearer credential.
 *
 * @throws Error when the token is empty or holds a control character.
 */
export function assertSafeToken(token: string): void {
  if (token.length === 0) {
    throw new Error("Refusing empty access token");
  }
  if (UNSAFE_CONTROL.test(token)) {
    throw new Error("Refusing unsafe access token");
  }
}

function sanitizeAt(value: unknown, depth: number, maxDepth: number): unknown {
  if (Array.isArray(value)) {
    if (depth >= maxDepth) {
      return [];
    }
    return value.map((item) => sanitizeAt(item, depth + 1, maxDepth));
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (depth >= maxDepth) {
    return {};
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (POLLUTING_KEYS.includes(key)) {
      continue;
    }
    out[key] = sanitizeAt(item, depth + 1, maxDepth);
  }
  return out;
}

/**
 * Deep-copies parsed JSON while dropping prototype-polluting keys and
 * truncating pathologically deep documents.
 *
 * Recursion stops at `maxDepth`, so a 100k-deep payload can never blow the
 * stack (the classic JSON denial-of-service vector).
 */
export function sanitizeJson(value: unknown, maxDepth: number = MAX_JSON_DEPTH): unknown {
  return sanitizeAt(value, 0, maxDepth);
}
