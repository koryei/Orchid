/**
 * Shared hardening primitives: structure budgets, prototype-pollution guards,
 * header sanitisation and secret redaction.
 */

/** Maximum object nesting accepted from untrusted input. */
export const MAX_DEPTH = 32;
/** Maximum number of values accepted from untrusted input. */
export const MAX_NODES = 20_000;
/** Maximum length of a single string accepted from untrusted input. */
export const MAX_STRING_LENGTH = 100_000;

const DANGEROUS_KEY = /^(?:__proto__|constructor|prototype)$/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE_FORBIDDEN = /[\0\r\n\u0001-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const BEARER_PATTERN = /\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const SECRET_PAIR =
  /(access_token|refresh_token|id_token|client_secret|client_id|token|password|secret|api[_-]?key)(["']?\s*[:=]\s*["']?)([^"'\s&,;]+)/gi;
const CONTROL_CHARS = /[\0\r\n]/;

/** True when `key` could mutate an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEY.test(key);
}

/** Reject prototype-polluting keys. */
export function assertSafeKey(key: string): void {
  if (isDangerousKey(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/**
 * Walk `value` iteratively (never recursively) and reject accessor properties,
 * prototype-polluting keys, excessive depth, excessive node counts and
 * oversized strings.
 */
export function assertSafeStructure(value: unknown, label = "payload"): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop();
    if (frame === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`${label} exceeds the maximum node budget (${MAX_NODES})`);
    }
    if (frame.depth > MAX_DEPTH) {
      throw new Error(`${label} exceeds the maximum nesting depth (${MAX_DEPTH})`);
    }
    const node = frame.node;
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new Error(`${label} contains a string longer than ${MAX_STRING_LENGTH} characters`);
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: frame.depth + 1 });
      }
      continue;
    }
    const record: Record<string, unknown> = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      assertSafeKey(key);
      const descriptor = Object.getOwnPropertyDescriptor(record, key);
      if (descriptor === undefined) {
        continue;
      }
      if (!("value" in descriptor)) {
        throw new Error(`${label} contains an accessor property: ${key}`);
      }
      stack.push({ node: descriptor.value, depth: frame.depth + 1 });
    }
  }
}

/** Validate a header name/value pair against CRLF and control-character injection. */
export function sanitizeHeader(name: string, value: string): { name: string; value: string } {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${redact(name)}`);
  }
  if (HEADER_VALUE_FORBIDDEN.test(value)) {
    throw new Error(`Invalid control character in header value for ${name}`);
  }
  return { name, value };
}

/** Remove bearer tokens and secret-looking pairs from a message before it is surfaced. */
export function redact(text: string): string {
  return text
    .replace(BEARER_PATTERN, "[redacted]")
    .replace(SECRET_PAIR, (_match: string, name: string, separator: string) => `${name}${separator}[redacted]`);
}

/** Reject control characters in URLs, paths and query values. */
export function assertNoControlChars(value: string, label: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
}
