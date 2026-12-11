/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper either returns a sanitised value or throws a short, value-free
 * error: an error message must never echo the credential or the payload that
 * caused it, otherwise a log line becomes the leak.
 */

/** Maximum nesting depth accepted in a JSON payload or tool input. */
const MAX_DEPTH = 16;
/** Maximum number of nodes visited while validating one payload. */
const MAX_NODES = 20_000;
/** Maximum length of a single path parameter. */
const MAX_PATH_PARAM = 512;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
/** Traversal, encoded separators, encoded control bytes, NUL and CRLF. */
const TRAVERSAL = /(?:\.\.|%2e|%2f|%5c|%0[0-9a-f]|%1[0-9a-f]|\/|\\|\u0000|[\r\n])/i;
const ABSOLUTE_URL = /^[a-z][a-z0-9+.-]*:/i;
const PATH_PARAM = /^[A-Za-z0-9._~:@!$&'()*+,;=%-]+$/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL = /[\u0000-\u0008\u000a-\u001f\u007f]/;
const CRLF = /[\r\n]/;

/** Fill one `{name}` template slot, rejecting traversal and origin injection. */
export function assertSafePathParam(name: string, value: string): string {
  if (ABSOLUTE_URL.test(value)) {
    throw new Error(`Invalid path parameter ${name}: absolute urls are not allowed`);
  }
  if (TRAVERSAL.test(value)) {
    throw new Error(`Invalid path parameter ${name}: path traversal is not allowed`);
  }
  if (value.length === 0 || value.length > MAX_PATH_PARAM) {
    throw new Error(`Invalid path parameter ${name}: length out of range`);
  }
  if (!PATH_PARAM.test(value)) {
    throw new Error(`Invalid path parameter ${name}: character not allowed`);
  }
  return encodeURIComponent(value);
}

/** Reject header names that are not RFC 7230 tokens. */
export function assertHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF / control characters in a header value (no value echo). */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Replace one known secret everywhere in a message. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length < 4) {
    return message;
  }
  return message.split(secret).join("[redacted]");
}

const CREDENTIAL = /\b(Training-Key|Authorization|X-Api-Key|api[-_]?key)\b\s*[:=]?\s*\S+/gi;
const BEARER = /\bBearer\s+\S+/gi;

/** Mask credential-shaped fragments of a free-form error message. */
export function redactCredentials(message: string): string {
  return message.replace(BEARER, "Bearer [redacted]").replace(CREDENTIAL, "$1=[redacted]");
}

/**
 * Reject prototype-polluting keys, cycles, absurd nesting and node bombs.
 *
 * Only plain JSON shapes are inspected; primitives and non-plain objects are
 * accepted so `Blob`, `FormData` and `undefined` query values keep working.
 */
export function assertSafeJson(value: unknown): void {
  const ancestors: object[] = [];
  let nodes = 0;

  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error("Payload rejected: node budget exceeded");
    }
    if (depth > MAX_DEPTH) {
      throw new Error("Payload rejected: nesting limit exceeded");
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (ancestors.includes(node)) {
      throw new Error("Payload rejected: cyclic reference");
    }
    ancestors.push(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else {
      for (const key of Object.keys(node)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Payload rejected: unsafe key ${key}`);
        }
        walk((node as Record<string, unknown>)[key], depth + 1);
      }
    }
    ancestors.pop();
  };

  walk(value, 0);
}
