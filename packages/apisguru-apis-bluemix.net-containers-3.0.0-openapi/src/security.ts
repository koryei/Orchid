/**
 * Hardening helpers shared by the SDK client: path-parameter and query-key
 * sanitisation, prototype-pollution-free JSON cloning, bounded payload
 * inspection for untrusted input and secret redaction in error messages.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted nesting depth of an untrusted JSON payload. */
export const MAX_PAYLOAD_DEPTH = 32;
/** Maximum accepted number of values in an untrusted JSON payload. */
export const MAX_PAYLOAD_NODES = 5000;
/** Maximum accepted length of a single string in an untrusted payload. */
export const MAX_PAYLOAD_STRING = 65536;

/**
 * Reject path-parameter values that could escape the endpoint template:
 * dot segments, encoded separators, backslashes and control characters.
 */
export function sanitizePathParam(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (value.includes("..") || value.includes("\\") || ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Path traversal blocked in path parameter: ${name}`);
  }
  return value;
}

/** True when an object key cannot pollute an object prototype. */
export function isSafeKey(key: string): boolean {
  return !UNSAFE_KEYS.has(key);
}

interface Frame {
  readonly value: unknown;
  readonly depth: number;
}

/**
 * Inspect an untrusted payload iteratively (no recursion) and return a
 * human-readable rejection reason, or `null` when the payload is acceptable.
 */
export function inspectPayload(root: unknown): string | null {
  const stack: Frame[] = [{ value: root, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    const value = frame.value;
    if (value === null || value === undefined) {
      continue;
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      return `Payload rejected: more than ${MAX_PAYLOAD_NODES} values`;
    }
    if (frame.depth > MAX_PAYLOAD_DEPTH) {
      return `Payload rejected: nesting deeper than ${MAX_PAYLOAD_DEPTH} levels`;
    }
    if (typeof value === "string") {
      if (value.length > MAX_PAYLOAD_STRING) {
        return `Payload rejected: string longer than ${MAX_PAYLOAD_STRING} characters`;
      }
      continue;
    }
    if (typeof value !== "object") {
      continue;
    }
    const children: readonly unknown[] = Array.isArray(value)
      ? value
      : Object.values(value as Record<string, unknown>);
    for (const child of children) {
      stack.push({ value: child, depth: frame.depth + 1 });
    }
  }
  return null;
}

/**
 * Deep-copy a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys, so a hostile body can never pollute a prototype.
 * Recursion is bounded by {@link MAX_PAYLOAD_DEPTH}.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error(`Payload rejected: nesting deeper than ${MAX_PAYLOAD_DEPTH} levels`);
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1));
  }
  const source = value as Record<string, unknown>;
  const target: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(source)) {
    if (!isSafeKey(key)) {
      continue;
    }
    target[key] = sanitizeJsonValue(child, depth + 1);
  }
  return target;
}

/** Replace every occurrence of a secret in a message with `[REDACTED]`. */
export function redactSecret(text: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
}

/** Return the first unsafe (`__proto__`, `constructor`, `prototype`) key found. */
export function findUnsafeKey(root: unknown): string | null {
  const stack: unknown[] = [root];
  let visited = 0;
  while (stack.length > 0) {
    const value = stack.pop();
    visited += 1;
    if (visited > MAX_PAYLOAD_NODES || value === null || typeof value !== "object") {
      continue;
    }
    for (const key of Object.keys(value)) {
      if (!isSafeKey(key)) {
        return key;
      }
      stack.push((value as Record<string, unknown>)[key]);
    }
  }
  return null;
}

const TOKEN_PATTERN = /\b[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;

/** Remove JWT-shaped secrets from a message before it is logged or returned. */
export function redactTokens(text: string): string {
  return text.replace(TOKEN_PATTERN, "[REDACTED]");
}
