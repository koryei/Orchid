/**
 * Defensive helpers shared by the SDK client and the MCP server.
 *
 * Every value that can reach a URL, a header or a JSON payload passes through
 * one of these guards, so hostile input is rejected before a request is built.
 */

/** Keys that can mutate an object prototype when assigned. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum JSON nesting accepted in a request body. */
const MAX_DEPTH = 12;
/** Maximum number of JSON nodes accepted in a request body. */
const MAX_NODES = 20_000;
/** Maximum length of a single JSON string value. */
const MAX_STRING = 100_000;
/** Maximum length of a path parameter value. */
const MAX_PATH_PARAM = 1_024;

/** Rejection raised by a guard. */
export class GuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GuardError";
  }
}

/** True when `key` could mutate an object prototype if assigned. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Reject CR, LF, NUL and other control characters in a header value. */
export function assertHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new GuardError("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject anything that is not a RFC 7230 token as a header name. */
export function assertHeaderName(name: string): string {
  if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(name)) {
    throw new GuardError("Invalid header name");
  }
  return name;
}

/** Reject a path parameter value that could escape its path segment. */
export function assertPathParam(name: string, value: string): string {
  if (value.length > MAX_PATH_PARAM) {
    throw new GuardError(`Path parameter too long: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new GuardError(`Invalid control character in path parameter: ${name}`);
  }
  if (/[\\]/.test(value)) {
    throw new GuardError(`Invalid path separator in path parameter: ${name}`);
  }
  if (/^\.*$/.test(value)) {
    throw new GuardError(`Path traversal blocked in path parameter: ${name}`);
  }
  return value;
}

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * Reject path templates that are not plain absolute paths: protocol-relative
 * URLs, embedded schemes, backslashes, control characters and dot segments.
 */
export function assertSafePath(path: string): string {
  if (!path.startsWith("/")) {
    throw new GuardError("Path must be absolute");
  }
  if (path.startsWith("//")) {
    throw new GuardError("Protocol-relative path blocked");
  }
  if (/[\\\u0000-\u001f\u007f]/.test(path)) {
    throw new GuardError("Invalid character in path");
  }
  if (path.includes("://")) {
    throw new GuardError("Absolute URL blocked in path");
  }
  for (const segment of path.split("/")) {
    const decoded = decodeSegment(segment);
    if (decoded === "." || decoded === "..") {
      throw new GuardError("Path traversal blocked");
    }
  }
  return path;
}

/** Reject prototype-polluting or control-character query parameter names. */
export function assertQueryKey(key: string): string {
  if (isUnsafeKey(key)) {
    throw new GuardError(`Unsafe query parameter name: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(key)) {
    throw new GuardError("Invalid control character in query parameter name");
  }
  return key;
}

/** Reject control characters in a query parameter value. */
export function assertQueryValue(value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new GuardError("Invalid control character in query parameter value");
  }
  return value;
}

interface Frame {
  readonly node: unknown;
  readonly depth: number;
}

/**
 * Walk a JSON-like payload and reject cycles, unsafe keys, oversized strings
 * and pathological nesting before it is serialised or validated.
 */
export function assertSafePayload(value: unknown): void {
  const seen = new WeakSet<object>();
  const stack: Frame[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const frame = stack.pop() as Frame;
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new GuardError("Payload too large");
    }
    if (frame.depth > MAX_DEPTH) {
      throw new GuardError("Payload nesting too deep");
    }
    const node = frame.node;
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        throw new GuardError("Payload string too long");
      }
      continue;
    }
    if (typeof node !== "object" || node === null) {
      continue;
    }
    if (seen.has(node)) {
      throw new GuardError("Payload contains a circular reference");
    }
    seen.add(node);
    const depth = frame.depth + 1;
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth });
      }
      continue;
    }
    for (const [key, child] of Object.entries(node)) {
      if (isUnsafeKey(key)) {
        throw new GuardError(`Unsafe object key: ${key}`);
      }
      stack.push({ node: child, depth });
    }
  }
}

/** True when {@link assertSafePayload} accepts the value. */
export function isSafePayload(value: unknown): boolean {
  try {
    assertSafePayload(value);
    return true;
  } catch {
    return false;
  }
}

/** Remove every secret from a message before it is surfaced to a caller. */
export function redact(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}
