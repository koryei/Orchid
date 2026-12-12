/**
 * Hardening primitives for the Data Box Edge SDK: header sanitisation,
 * credential redaction, path-segment encoding and bounded-structure guards.
 * Every helper is pure and dependency free so it tree-shakes into the bundle.
 */

/** Placeholder substituted for any credential found in a message. */
export const REDACTED = "[REDACTED]";

/** Maximum accepted length of a single string in a request payload. */
export const MAX_STRING_LENGTH = 8192;

/** Maximum accepted nesting depth of a request payload. */
export const MAX_DEPTH = 32;

/** Maximum accepted number of values in a request payload. */
export const MAX_NODES = 20000;

/** Keys that allow prototype pollution when merged into a plain object. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CRLF = /[\r\n]/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const BEARER = /Bearer\s+[^\s,;]+/gi;
const NAMED_SECRET = /((?:access_token|api[-_]?key|authorization|password|secret|sig|token)=)[^&\s,;]+/gi;

/** Reject header names that are not RFC 7230 tokens (blocks header injection). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF sequences and control characters inside a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Mask bearer tokens and well-known secret parameters inside a message. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text.replace(BEARER, `Bearer ${REDACTED}`).replace(NAMED_SECRET, `$1${REDACTED}`);
  for (const secret of secrets) {
    if (secret.length >= 6) {
      out = out.split(secret).join(REDACTED);
    }
  }
  return out;
}

/** URI-encode one path parameter, refusing dot segments that walk up a path. */
export function encodePathSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

/** Read an own string property of a parameter bag, ignoring inherited values. */
export function ownParam(params: object, key: string): string | undefined {
  if (!Object.prototype.hasOwnProperty.call(params, key)) {
    return undefined;
  }
  const value = (params as Record<string, unknown>)[key];
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== "string") {
    throw new Error(`Invalid path parameter type: ${key}`);
  }
  return value;
}

/**
 * Iteratively bound a request payload: refuses prototype-polluting keys,
 * oversized strings, too many nodes and too deep nesting before the payload
 * reaches `JSON.stringify` or a schema parser.
 */
export function assertSafeStructure(root: unknown): void {
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value: root, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload exceeds maximum node count");
    }
    if (current.depth > MAX_DEPTH) {
      throw new Error("Payload exceeds maximum nesting depth");
    }
    const value = current.value;
    if (typeof value === "string") {
      if (value.length > MAX_STRING_LENGTH) {
        throw new Error("Payload string exceeds maximum length");
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: current.depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Forbidden object key in payload: ${key}`);
        }
        stack.push({ value: (value as Record<string, unknown>)[key], depth: current.depth + 1 });
      }
    }
  }
}
