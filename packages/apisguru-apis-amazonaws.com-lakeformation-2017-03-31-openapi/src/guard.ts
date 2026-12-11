/**
 * Payload and message guards for the SDK.
 *
 * `safeBody` rebuilds a request body as own data properties only (defeating
 * prototype pollution) while enforcing depth and node budgets (defeating
 * oversized / deeply nested payload denial of service). `redactSecrets`
 * scrubs credential-shaped text so tokens never reach an error message.
 */
import { hasControlChars, isDangerousKey } from "./url";

/** Maximum nesting depth accepted in a request body. */
export const MAX_BODY_DEPTH = 24;

/** Maximum number of values accepted in a request body. */
export const MAX_BODY_NODES = 50_000;

/** Maximum length of a single string value in a request body. */
export const MAX_STRING_LENGTH = 1_048_576;

/** A value that survived sanitisation. */
export type SafeValue = string | number | boolean | null | SafeValue[] | { [key: string]: SafeValue };

/** Pattern matching credential-shaped text. */
const SECRET_PATTERNS: ReadonlyArray<RegExp> = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /AWS4-HMAC-SHA256[^\n]*/gi,
  /\b(?:token|secret|password|authorization|sessiontoken|accesskeyid)\b\s*[:=]\s*"[^"]*"/gi,
  /\b[A-Za-z0-9+/_-]{40,}={0,2}\b/g,
];

/** Replaces credential-shaped substrings of `text` with a placeholder. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[redacted]");
  }
  return out;
}

/**
 * Deep-copies `value` into plain own-property containers.
 *
 * Throws when the payload nests deeper than {@link MAX_BODY_DEPTH}, holds more
 * than {@link MAX_BODY_NODES} values, contains a string longer than
 * {@link MAX_STRING_LENGTH} or a non-finite number. Prototype-mutating keys are
 * dropped instead of being assigned.
 */
export function safeBody(value: unknown): SafeValue {
  let nodes = 0;

  const walk = (current: unknown, depth: number): SafeValue => {
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new Error("Refusing oversized request body");
    }
    if (depth > MAX_BODY_DEPTH) {
      throw new Error("Refusing deeply nested request body");
    }
    if (current === null || typeof current === "boolean") {
      return current;
    }
    if (typeof current === "number") {
      if (!Number.isFinite(current)) {
        throw new Error("Refusing non-finite number in request body");
      }
      return current;
    }
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) {
        throw new Error("Refusing oversized string in request body");
      }
      return current;
    }
    if (Array.isArray(current)) {
      return current.map((entry) => walk(entry, depth + 1));
    }
    if (typeof current === "object") {
      const out: { [key: string]: SafeValue } = {};
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (isDangerousKey(key) || hasControlChars(key)) {
          continue;
        }
        const entry = (current as Record<string, unknown>)[key];
        if (entry === undefined) {
          continue;
        }
        Object.defineProperty(out, key, {
          value: walk(entry, depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return out;
    }
    throw new Error("Refusing unsupported value in request body");
  };

  return walk(value, 0);
}
