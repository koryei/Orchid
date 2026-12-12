/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper here is pure and allocation-light so the gzipped bundle stays
 * small. Each one either returns a sanitised value or throws a short, static
 * message that never contains the offending input (secrets must not leak into
 * error messages or logs).
 */

/** Longest path parameter, header value or string input the SDK accepts. */
export const MAX_INPUT_LENGTH = 2_048;

/** Deepest object/array nesting accepted before input is treated as hostile. */
export const MAX_INPUT_DEPTH = 24;

/** Keys that can rewrite an object's prototype chain when merged. */
const POLLUTING_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Percent-encoded path separators and dot segments that survive encoding. */
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%00/i;

/** Control characters that have no business inside a single path segment. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/**
 * Validate one path parameter.
 *
 * Rejects oversized values, scheme/authority tricks, dot segments, encoded
 * traversal (`%2e%2e`, `%2f`, `%5c`), raw separators, NUL bytes and CRLF.
 * Returns the value unchanged so callers can `encodeURIComponent` it next.
 * Every check is a single bounded regex pass, so hostile input cannot trigger
 * catastrophic backtracking.
 */
export function assertPathParam(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_INPUT_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith("//") || value.includes("@")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (
    CONTROL_CHARS.test(value) ||
    ENCODED_TRAVERSAL.test(value) ||
    value.includes("/") ||
    value.includes("\\") ||
    value === "." ||
    value === ".."
  ) {
    throw new Error("Path traversal segment rejected");
  }
  return value;
}

/** Reject header values containing CR, LF, NUL or an oversized payload. */
export function assertHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value) || value.length > MAX_INPUT_LENGTH) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Header names must be RFC 7230 tokens; anything else is rejected. */
export function assertHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9a-z-]+$/i.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Reject an input tree that is too deep or carries prototype-polluting keys.
 *
 * Iterative (explicit stack) so a hostile payload can never blow the call
 * stack, and it never mutates the value it inspects.
 */
export function assertSafeInput(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > MAX_INPUT_LENGTH) {
        throw new Error("Input string too long");
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node)) {
      if (POLLUTING_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
}

/** Redact anything that looks like a bearer token or a long opaque secret. */
export function redact(value: string): string {
  return value
    .replace(/bearer\s+[^\s,;]+/gi, "Bearer [redacted]")
    .replace(/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g, "[redacted]")
    .replace(/\b[A-Za-z0-9_-]{40,}\b/g, "[redacted]");
}
