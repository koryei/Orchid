/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every guard refuses hostile input by throwing: control characters in paths
 * or headers, dot-segment path traversal, and oversized, deeply nested or
 * prototype-polluting MCP payloads. Error messages never echo a credential.
 */

const CONTROL = /[\r\n\0]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const DOT_SEGMENT = /^(?:\.|%2e){1,2}$/i;

const MAX_DEPTH = 32;
const MAX_NODES = 4096;
const MAX_STRING = 65536;
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Error thrown when a request or payload would be unsafe to process. */
export class UnsafeRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeRequestError";
  }
}

/** Rejects header names and values carrying CR, LF or NUL (header injection). */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new UnsafeRequestError("invalid header name: only RFC 7230 tokens are allowed");
  }
  for (const text of [name, value]) {
    if (CONTROL.test(text)) {
      throw new UnsafeRequestError(`invalid header "${name}": control characters are not allowed`);
    }
  }
}

/** Validates every header of a caller-supplied header map. */
export function assertSafeHeaders(headers: Record<string, string> | undefined): void {
  if (headers === undefined) {
    return;
  }
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, String(value));
  }
}

/** Returns the token unchanged, or throws when it could inject a header. */
export function assertSafeToken(token: string): string {
  if (CONTROL.test(token)) {
    throw new UnsafeRequestError("invalid auth token: control characters are not allowed");
  }
  return token;
}

/**
 * Rejects paths carrying a raw control character, or whose segments are `.` or
 * `..` (raw or percent-encoded), which would let a request walk out of its
 * endpoint. Percent-encoded separators stay inside one segment and are kept.
 */
export function assertSafePath(path: string): void {
  if (CONTROL.test(path)) {
    throw new UnsafeRequestError("refusing to send a request with control characters in the path");
  }
  const pathname = (path.split("#")[0] ?? "").split("?")[0] ?? "";
  for (const raw of pathname.split("/")) {
    if (raw.length === 0) {
      continue;
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
      throw new UnsafeRequestError("refusing to send a request with a malformed path segment");
    }
    if (decoded === "." || decoded === ".." || DOT_SEGMENT.test(raw)) {
      throw new UnsafeRequestError("refusing to send a path that escapes its endpoint");
    }
  }
}

/**
 * Walks a payload without recursion, rejecting prototype-polluting keys,
 * excessive nesting, too many values and oversized strings.
 */
export function assertSafeInput(value: unknown): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let seen = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    seen += 1;
    if (seen > MAX_NODES) {
      throw new UnsafeRequestError("MCP input rejected: too many values");
    }
    if (entry.depth > MAX_DEPTH) {
      throw new UnsafeRequestError("MCP input rejected: nesting is too deep");
    }
    const node = entry.node;
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        throw new UnsafeRequestError("MCP input rejected: string is too long");
      }
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.getOwnPropertyNames(record)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new UnsafeRequestError(`MCP input rejected: unsafe key "${key}"`);
        }
        stack.push({ node: record[key], depth: entry.depth + 1 });
      }
    }
  }
}

/** Boolean form of {@link assertSafeInput}, for Zod refinements. */
export function isSafeInput(value: unknown): boolean {
  try {
    assertSafeInput(value);
    return true;
  } catch {
    return false;
  }
}

/** Removes a credential from an error message and flattens it to one line. */
export function redactToken(message: string, token: string | null): string {
  const withoutToken =
    token === null || token.length === 0 ? message : message.split(token).join("[redacted]");
  return withoutToken.replace(/[\r\n]+/g, " ").slice(0, 200);
}
