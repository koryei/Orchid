/**
 * Input hardening shared by the SDK client and the MCP server.
 *
 * Every value that crosses a trust boundary is checked here before it can
 * reach a request: JSON payloads are walked iteratively (so a hostile deep
 * nesting cannot blow the stack), header names and values are validated
 * against CRLF injection, operation ids are restricted to identifier
 * characters, and base URLs are pinned to http(s) without embedded
 * credentials.
 *
 * Error messages deliberately never echo the offending value: a rejected
 * payload may itself contain a bearer token.
 */

/** Maximum nesting depth accepted for one JSON payload. */
export const MAX_DEPTH = 32;
/** Maximum number of containers accepted in one JSON payload. */
export const MAX_NODES = 20_000;
/** Maximum length of one string value. */
export const MAX_STRING = 65_536;
/** Maximum length of one object key. */
export const MAX_KEY = 256;

const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const OPERATION_ID = /^[A-Za-z][A-Za-z0-9]{0,127}$/;
const REGION = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Thrown when a value crosses a trust boundary with an unsafe shape. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/**
 * Walks `value` and returns the first safety violation, or null when the
 * payload is acceptable. Iterative on purpose: recursion on attacker supplied
 * nesting is itself a denial-of-service vector.
 */
export function jsonSafety(value: unknown): string | null {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    const current = entry.value;
    if (entry.depth > MAX_DEPTH) return "nesting is too deep";
    if (typeof current === "string") {
      if (current.length > MAX_STRING) return "a string value is too long";
      continue;
    }
    if (current === null || typeof current !== "object") continue;
    nodes += 1;
    if (nodes > MAX_NODES) return "the payload has too many values";
    if (Array.isArray(current)) {
      if (current.length > MAX_NODES) return "an array is too long";
      for (const item of current) stack.push({ value: item, depth: entry.depth + 1 });
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(current)) {
      if (BLOCKED_KEYS.has(key)) return "the payload contains a forbidden key";
      if (key.length > MAX_KEY) return "an object key is too long";
      stack.push({ value: record[key], depth: entry.depth + 1 });
    }
  }
  return null;
}

/** True when `value` is a safe JSON payload. */
export function isSafeJson(value: unknown): boolean {
  return jsonSafety(value) === null;
}

/** Throws {@link UnsafeInputError} unless `value` is a safe JSON payload. */
export function assertSafeJson(value: unknown): void {
  const reason = jsonSafety(value);
  if (reason !== null) {
    throw new UnsafeInputError(`Unsafe payload rejected: ${reason}`);
  }
}

/** Validates one header name/value pair against CRLF and control injection. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new UnsafeInputError("Unsafe header rejected: invalid header name");
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new UnsafeInputError("Unsafe header rejected: CRLF or control characters");
  }
  if (value.length > MAX_STRING) {
    throw new UnsafeInputError("Unsafe header rejected: value is too long");
  }
}

/** Validates an operation id before it is spliced into a path or header. */
export function assertSafeOperationId(operationId: string): void {
  if (!OPERATION_ID.test(operationId)) {
    throw new UnsafeInputError("Unsafe operation id rejected");
  }
}

/** Validates a region label used to build the default service host. */
export function assertSafeRegion(region: string): void {
  if (!REGION.test(region) || region.includes("..")) {
    throw new UnsafeInputError("Unsafe region rejected");
  }
}

function isLoopback(host: string): boolean {
  return (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".localhost")
  );
}

/**
 * Parses a base URL, refusing non-HTTP protocols, embedded credentials and
 * cleartext HTTP to anything that is not the local machine. The returned URL
 * is the only origin the SDK will ever talk to.
 */
export function parseBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new UnsafeInputError("Unsafe base URL rejected: not an absolute URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new UnsafeInputError("Unsafe base URL rejected: unsupported protocol");
  }
  if (url.username !== "" || url.password !== "") {
    throw new UnsafeInputError("Unsafe base URL rejected: embedded credentials");
  }
  if (url.protocol === "http:" && !isLoopback(url.hostname)) {
    throw new UnsafeInputError("Unsafe base URL rejected: cleartext HTTP to a remote host");
  }
  return url;
}
