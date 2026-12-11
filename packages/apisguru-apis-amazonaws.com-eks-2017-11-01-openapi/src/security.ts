/**
 * Input hardening shared by the SDK transport, the MCP server and the
 * credential provider.
 *
 * Every helper here treats its argument as hostile: JSON payloads are walked
 * with depth, size and key limits, header names and values are validated
 * against the HTTP grammar, and free-form text is redacted before it can reach
 * an error message or a log line.
 */

/** Deepest object/array nesting accepted in an inbound payload. */
export const MAX_JSON_DEPTH = 24;

/** Largest serialized payload accepted, in characters. */
export const MAX_JSON_BYTES = 262_144;

/** Largest number of walked nodes accepted in one payload. */
export const MAX_INPUT_ITEMS = 10_000;

/** Longest single string accepted inside a payload. */
export const MAX_TEXT_LENGTH = 65_536;

/** Keys that can rewrite a prototype when copied with assignment. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Returns true when `key` is a prototype-polluting property name. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Deep-copies `value`, dropping prototype-polluting keys and refusing
 * oversized strings or excessive nesting.
 *
 * @throws Error when the payload is too deep, too large or too long.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting exceeds the safe depth limit");
  }
  if (value === null) {
    return null;
  }
  if (typeof value === "string") {
    if (value.length > MAX_TEXT_LENGTH) {
      throw new Error("Payload string exceeds the maximum length");
    }
    return value;
  }
  if (typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_INPUT_ITEMS) {
      throw new Error("Payload array exceeds the maximum number of items");
    }
    return value.map((item) => sanitizeJson(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const clean: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(source)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    clean[key] = sanitizeJson(item, depth + 1);
  }
  return clean;
}

/**
 * Serializes `value` after {@link sanitizeJson} and enforces the byte cap.
 *
 * @throws Error when the sanitized payload is larger than {@link MAX_JSON_BYTES}.
 */
export function serializeJson(value: unknown): string {
  const text = JSON.stringify(sanitizeJson(value));
  const out = text === undefined ? "" : text;
  if (out.length > MAX_JSON_BYTES) {
    throw new Error("Payload exceeds the maximum serialized size");
  }
  return out;
}

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/**
 * Validates one HTTP header against the field-name and field-value grammars.
 *
 * @throws Error when the name is malformed or the value can inject a line.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (/[\u0000\r\n]/.test(value)) {
    throw new Error(`Refusing header injection in ${name}`);
  }
}

/**
 * Validates every entry of a header bag.
 *
 * @throws Error when any header is malformed or injectable.
 */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /AKIA[0-9A-Z]{16}/g,
  /(?:token|secret|password|credential)["'\s:=]+[A-Za-z0-9._~+/=-]{8,}/gi,
];

/**
 * Removes credential-shaped substrings from free-form text and truncates it,
 * so an error message can never echo a bearer token, access key or secret.
 */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  return out.slice(0, 512);
}

/**
 * Rejects MCP tool input that is too deep, too large or carries a
 * prototype-polluting key before a Zod schema ever touches it.
 *
 * @throws Error when the input violates any structural limit.
 */
export function guardToolInput(input: unknown): void {
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_INPUT_ITEMS) {
      throw new Error("MCP tool input exceeds the maximum size");
    }
    if (depth > MAX_JSON_DEPTH) {
      throw new Error("MCP tool input exceeds the maximum nesting depth");
    }
    if (typeof value === "string") {
      if (value.length > MAX_TEXT_LENGTH) {
        throw new Error("MCP tool input exceeds the maximum size");
      }
      return;
    }
    if (value === null || typeof value !== "object") {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
      return;
    }
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("MCP tool input contains a forbidden key");
      }
      walk(item, depth + 1);
    }
  };
  walk(input, 0);
}
