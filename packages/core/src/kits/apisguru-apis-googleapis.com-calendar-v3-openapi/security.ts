/**
 * Security primitives shared by the SDK client and the MCP server:
 * control-character validation, secret redaction, prototype-pollution
 * defence and payload depth limits.
 */

/** Matches C0/C1 control characters, including CR and LF. */
const CONTROL_CHAR = /[\u0000-\u001F\u007F]/;

/** Keys that can mutate a JavaScript prototype when copied into an object. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting accepted in request, response and tool payloads. */
export const MAX_PAYLOAD_DEPTH = 64;

/** Credential-bearing parameter and field names, in snake and camel case. */
const SECRET_NAMES =
  "oauth_token|access_token|id_token|refresh_token|client_secret|api_key|accessToken|refreshToken|idToken|clientSecret|apiKey";

/** `?name=value` or `&name=value` inside a request URL. */
const QUERY_SECRET = new RegExp(`([?&](?:${SECRET_NAMES}|key)=)[^&\\s"']*`, "gi");

/** `"name": "value"` or `name=value` inside a JSON payload or log line. */
const FIELD_SECRET = new RegExp(`(["']?(?:${SECRET_NAMES})["']?\\s*[:=]\\s*["']?)[^"',}\\s]+`, "gi");

/** `Bearer <credential>` authorization headers. */
const BEARER_SECRET = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;

/** `authorization: <credential>` header dumps. */
const AUTH_HEADER = /(authorization["']?\s*[:=]\s*["']?)[^"',\s}]+/gi;

/** True when the string contains a control character (CRLF, NUL, ...). */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHAR.test(value);
}

/** True when the key must never be copied into a target object. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Mask OAuth tokens, API keys and bearer credentials inside a message so that
 * they never reach logs or error surfaces.
 *
 * Handles credentials in request URLs (`?oauth_token=`), in JSON payloads
 * (`"refresh_token": "..."`), in `authorization` headers and after `Bearer`.
 */
export function redactSecrets(message: string): string {
  return message
    .replace(QUERY_SECRET, "$1[REDACTED]")
    .replace(BEARER_SECRET, "Bearer [REDACTED]")
    .replace(AUTH_HEADER, "$1[REDACTED]")
    .replace(FIELD_SECRET, "$1[REDACTED]");
}

/**
 * Deep copy a JSON-like value while dropping `__proto__`, `constructor` and
 * `prototype` keys, which can never be assigned safely.
 *
 * @throws when the value nests deeper than {@link MAX_PAYLOAD_DEPTH}.
 */
export function stripUnsafeKeys(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripUnsafeKeys(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isUnsafeKey(key)) continue;
      clean[key] = stripUnsafeKeys(item, depth + 1);
    }
    return clean;
  }
  return value;
}

/**
 * Follow the prototype chain of a value and return every property key found
 * on it, including keys such as `__proto__` that never become own properties.
 */
export function propertyChainKeys(value: unknown): string[] {
  const keys: string[] = [];
  let cursor: unknown = value;
  while (cursor !== null && cursor !== undefined && cursor !== Object.prototype) {
    keys.push(...Object.getOwnPropertyNames(cursor));
    cursor = Object.getPrototypeOf(cursor);
  }
  return keys;
}

/**
 * Iteratively check whether a value nests deeper than `limit`.
 *
 * Uses an explicit stack so that hostile inputs cannot overflow the call stack.
 */
export function exceedsDepth(value: unknown, limit: number = MAX_PAYLOAD_DEPTH): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    if (entry.depth > limit) return true;
    const node = entry.node;
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: entry.depth + 1 });
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const item of Object.values(node as Record<string, unknown>)) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
    }
  }
  return false;
}
