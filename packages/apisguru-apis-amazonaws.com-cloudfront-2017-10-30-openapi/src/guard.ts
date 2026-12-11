/**
 * Input-hardening helpers shared by the CloudFront SDK client and MCP server.
 *
 * Every helper fails closed: hostile input raises an error instead of being
 * forwarded, and error messages never echo the offending value so credentials
 * cannot leak into logs.
 */

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SECRET_QUERY = /((?:token|secret|password|signature|credential|api[-_]?key|authorization)=)[^&\s"']+/gi;
const BEARER = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;
const SIGV4 = /(AWS4-HMAC-SHA256\s+)[^\s,]+/g;

/** Longest accepted request body string. */
export const MAX_BODY_LENGTH = 1_048_576;
/** Longest accepted pagination marker. */
export const MAX_MARKER_LENGTH = 1_024;
/** Longest accepted single query-string value. */
export const MAX_QUERY_VALUE_LENGTH = 4_096;
/** Deepest accepted JSON document nesting. */
export const MAX_DOCUMENT_DEPTH = 10;
/** Largest accepted JSON document node count. */
export const MAX_DOCUMENT_NODES = 4_096;

/** Throws when `value` contains CR, LF, NUL or another control character. */
export function assertNoControlChars(label: string, value: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Refusing ${label}: control characters are not allowed`);
  }
}

/** Throws when a header name is not an RFC 7230 token or its value has CRLF. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Refusing header: invalid header name");
  }
  assertNoControlChars(`header "${name}"`, value);
}

/** Validates every header of a header map. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
  }
}

/**
 * Percent-encodes one path parameter and neutralises dot segments so a value
 * such as `..` can never climb out of its position in the URL.
 */
export function encodePathValue(value: string): string {
  assertNoControlChars("path parameter", value);
  return encodeURIComponent(value).replace(/^(?:\.|%2E)+$/, (dots) => dots.replace(/\./g, "%2E"));
}

/**
 * Rejects request paths containing control characters, malformed escapes or
 * `.`/`..` segments (raw or percent-encoded).
 */
export function assertSafeRelativePath(path: string): void {
  assertNoControlChars("request path", path);
  const withoutFragment = path.split("#")[0] ?? "";
  const pathname = withoutFragment.split("?")[0] ?? "";
  for (const raw of pathname.split("/")) {
    let segment = raw;
    try {
      segment = decodeURIComponent(raw);
    } catch {
      throw new Error("Refusing request path: malformed percent-encoding");
    }
    if (segment === "." || segment === "..") {
      throw new Error("Refusing request path: dot segments are not allowed");
    }
    if (segment.includes("@") || segment.includes("\\")) {
      throw new Error("Refusing request path: authority-smuggling characters are not allowed");
    }
  }
}

/** Rejects prototype-polluting query keys. */
export function assertSafeQueryKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error("Refusing query parameter: unsafe key");
  }
  assertNoControlChars("query parameter name", key);
}

/** Rejects oversized query values and values carrying CRLF or other controls. */
export function assertSafeQueryValue(key: string, value: string): void {
  assertNoControlChars(`query parameter "${key}"`, value);
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Refusing query parameter "${key}": value is too long`);
  }
}

/**
 * Validates a JSON-like document: bounded depth, bounded node count, bounded
 * string length and no `__proto__`/`constructor`/`prototype` keys.
 */
export function assertSafeDocument(value: unknown): void {
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_DOCUMENT_NODES) {
      throw new Error("Refusing document: too many nodes");
    }
    if (depth > MAX_DOCUMENT_DEPTH) {
      throw new Error("Refusing document: nesting is too deep");
    }
    if (typeof node === "string") {
      if (node.length > MAX_BODY_LENGTH) {
        throw new Error("Refusing document: value is too long");
      }
      return;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error("Refusing document: unsafe key");
        }
        walk(child, depth + 1);
      }
    }
  };
  walk(value, 0);
}

/** Boolean form of {@link assertSafeDocument}, for Zod refinements. */
export function isBoundedDocument(value: unknown): boolean {
  try {
    assertSafeDocument(value);
    return true;
  } catch {
    return false;
  }
}

/** Removes bearer tokens, SigV4 signatures and secret query values from text. */
export function redactSecrets(text: string): string {
  return text
    .replace(BEARER, "$1[redacted]")
    .replace(SIGV4, "$1[redacted]")
    .replace(SECRET_QUERY, "$1[redacted]");
}

/**
 * Coalesces concurrent asynchronous work: while a task is in flight every
 * caller shares its promise, so a token refresh can never run twice at once.
 */
export class SingleFlight<T> {
  private pending: Promise<T> | null = null;

  run(task: () => Promise<T>): Promise<T> {
    if (this.pending === null) {
      this.pending = task().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }
}

/** Extracts credential substrings from a header map so they can be redacted. */
export function collectSecrets(headers: Headers | Record<string, string>): string[] {
  const out: string[] = [];
  const entries =
    headers instanceof Headers ? [...headers.entries()] : Object.entries(headers);
  for (const [name, value] of entries) {
    if (name.toLowerCase() !== "authorization") {
      continue;
    }
    out.push(value);
    const parts = value.trim().split(/\s+/);
    const credential = parts[parts.length - 1];
    if (credential !== undefined && credential.length >= 8) {
      out.push(credential);
    }
  }
  return out;
}

/** Replaces every occurrence of `secrets` in `text` with a fixed marker. */
export function redactKnown(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length < 4) {
      continue;
    }
    out = out.split(secret).join("[redacted]");
  }
  return out;
}
