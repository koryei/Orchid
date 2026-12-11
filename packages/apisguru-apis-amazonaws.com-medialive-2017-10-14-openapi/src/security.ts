/**
 * Hostile-input hardening shared by the SDK transport and the MCP server.
 *
 * Every guard here either neutralises an attack (sanitising) or refuses it by
 * throwing an error whose message never echoes the offending value, so a
 * hostile payload can never leak credentials into logs.
 */

/** Names that would reach the prototype chain when merged into an object. */
const POLLUTING_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted length of a single header value. */
const MAX_HEADER_VALUE = 4096;

/** Maximum accepted length of a query value. */
const MAX_QUERY_VALUE = 8192;

/** Maximum accepted JSON nesting depth of a request body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum accepted serialised size of a request body, in characters. */
export const MAX_BODY_CHARS = 1_048_576;

/** Maximum accepted number of JSON nodes in one request body. */
export const MAX_BODY_NODES = 10_000;

/** Maximum accepted number of query parameters on one request. */
export const MAX_QUERY_KEYS = 256;

/**
 * Error carrying a stable `code` and a fixed, value-free message.
 *
 * The constructor never interpolates the rejected input, so tokens, ARNs or
 * header payloads can never end up in an error message or log line.
 */
export class SecurityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

function refuse(code: string, message: string): never {
  throw new SecurityError(code, message);
}

/** True when `key` would mutate an object prototype when assigned. */
export function isPollutingKey(key: string): boolean {
  return POLLUTING_KEYS.has(key);
}

/**
 * Returns `value` only when it carries its own property: prototype members
 * such as `constructor` or `__proto__` are never inherited accidentally.
 */
export function ownValue(source: Record<string, unknown>, key: string): unknown {
  if (isPollutingKey(key) || !Object.prototype.hasOwnProperty.call(source, key)) {
    return undefined;
  }
  return source[key];
}

/**
 * Deep-copies a JSON-like value into prototype-free containers, dropping
 * `__proto__`, `constructor` and `prototype` keys. Cycles are refused.
 */
export function sanitizeValue(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (depth > MAX_BODY_DEPTH) {
    refuse("BODY_TOO_DEEP", "Request body nesting is too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    refuse("BODY_CYCLE", "Request body contains a cycle");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1, seen));
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, item] of Object.entries(value)) {
    if (isPollutingKey(key)) {
      continue;
    }
    Object.defineProperty(out, key, {
      value: sanitizeValue(item, depth + 1, seen),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}

/**
 * Checks a JSON-like payload against the depth and node budgets iteratively
 * (no recursion, so a deeply nested hostile payload cannot exhaust the stack).
 *
 * @returns `null` when the payload fits the budget, otherwise a fixed reason
 *   that never echoes the payload itself.
 */
export function jsonBudgetProblem(value: unknown): string | null {
  if (value === null || typeof value !== "object") {
    return null;
  }
  let nodes = 0;
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      return "Request body has too many values";
    }
    if (frame.depth > MAX_BODY_DEPTH) {
      return "Request body nesting is too deep";
    }
    const node = frame.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    const children: unknown[] = Array.isArray(node) ? node : Object.values(node);
    for (const child of children) {
      stack.push({ node: child, depth: frame.depth + 1 });
    }
  }
  return null;
}

/**
 * Serialises a request body after sanitising it and enforcing the size and
 * depth budget.
 *
 * @throws SecurityError when the body is too large, too deeply nested or cyclic.
 */
export function serializeBody(body: unknown): string {
  const clean = sanitizeValue(body);
  const text = JSON.stringify(clean);
  if (text === undefined) {
    refuse("BODY_INVALID", "Request body is not serialisable");
  }
  if (text.length > MAX_BODY_CHARS) {
    refuse("BODY_TOO_LARGE", "Request body exceeds the size limit");
  }
  return text;
}

/**
 * Validates one header name/value pair, refusing CRLF and other control
 * characters that would split the header block.
 *
 * @throws SecurityError when the name or value is unsafe.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    refuse("HEADER_NAME_INVALID", "Refusing a header with an invalid name");
  }
  if (/[\r\n\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    refuse("HEADER_VALUE_INVALID", "Refusing a header value containing control characters");
  }
  if (value.length > MAX_HEADER_VALUE) {
    refuse("HEADER_VALUE_TOO_LARGE", "Refusing an oversized header value");
  }
}

/**
 * Validates a query parameter name and value, refusing control characters and
 * oversized payloads.
 *
 * @throws SecurityError when the name or value is unsafe.
 */
export function assertSafeQuery(key: string, value: string): void {
  if (/[\u0000-\u001f\u007f]/.test(key)) {
    refuse("QUERY_KEY_INVALID", "Refusing a query parameter with an invalid name");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    refuse("QUERY_VALUE_INVALID", "Refusing a query value containing control characters");
  }
  if (value.length > MAX_QUERY_VALUE) {
    refuse("QUERY_VALUE_TOO_LARGE", "Refusing an oversized query value");
  }
}

/**
 * Replaces credential-looking substrings (`Bearer`/`Basic` tokens, signed
 * query fields and long opaque secrets) with a fixed placeholder. Percent
 * encoded forms are covered because URLs are often logged encoded.
 */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)(%20|\s)+[A-Za-z0-9._~+/=%:-]+/gi, "$1 [redacted]")
    .replace(
      /\b(Signature|Credential|Security-Token|SessionToken|AccessKeyId|token|password|api_key)(=|%3D)[^&\s"']+/gi,
      "$1=[redacted]"
    )
    .replace(/\b(AKIA|ASIA)[A-Z0-9]{12,}\b/g, "[redacted]");
}
