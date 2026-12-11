/**
 * Hostile-input hardening helpers for the NetApp SDK.
 *
 * Every export here is pure: URL/path sanitisation (SSRF and path traversal),
 * header-value validation (CRLF injection), JSON payload sanitisation
 * (prototype pollution, depth and size limits), response guarding (oversized /
 * deeply nested bodies) and single-flight token acquisition so concurrent
 * requests never race an OAuth refresh.
 */

/** Resource limits applied to untrusted request and response payloads. */
export interface GuardLimits {
  /** Maximum serialized payload size in characters. */
  readonly maxBytes: number;
  /** Maximum nesting depth of a JSON document. */
  readonly maxDepth: number;
}

/** Conservative defaults: 8 MiB of JSON, 32 levels of nesting. */
export const DEFAULT_LIMITS: GuardLimits = { maxBytes: 8 * 1024 * 1024, maxDepth: 32 };

/** Keys that can mutate an object's prototype chain when merged. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const PATH_UNSAFE = /[\\?#\u0000-\u001f\u007f]/;
const ENCODED_SEPARATOR = /%2e|%2f|%5c/i;
const MAX_URL_LENGTH = 4096;

/** Reject header names/values that could smuggle a second header or response. */
export function assertSafeHeaderValue(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in header ${name}`);
  }
}

/** Reject traversal, encoded separators and control characters in a request path. */
export function assertSafePath(path: string): void {
  if (!path.startsWith("/")) {
    throw new Error("Path must be absolute");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative path is not allowed");
  }
  if (ENCODED_SEPARATOR.test(path)) {
    throw new Error("Encoded path traversal is not allowed");
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    throw new Error("Malformed percent-encoding in path");
  }
  if (PATH_UNSAFE.test(decoded)) {
    throw new Error("Unsafe character in path");
  }
  for (const segment of decoded.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Path traversal is not allowed");
    }
  }
}

/** Reject credential-bearing, non-HTTP or over-long URLs (SSRF defence). */
export function assertSafeUrl(url: URL, expectedOrigin?: string): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("URL credentials are not allowed");
  }
  if (expectedOrigin !== undefined && url.origin !== expectedOrigin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.href.length > MAX_URL_LENGTH) {
    throw new Error("URL exceeds maximum length");
  }
}

/** Throw when a JSON document nests deeper than `maxDepth` (iterative, no stack risk). */
export function assertDepth(value: unknown, maxDepth: number): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    if (item.depth > maxDepth) {
      throw new Error(`Payload nesting exceeds ${maxDepth} levels`);
    }
    const node = item.node;
    if (Array.isArray(node)) {
      for (const child of node as unknown[]) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const child of Object.values(node as Record<string, unknown>)) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    }
  }
}

function sanitizeNode(value: unknown, maxDepth: number, depth: number): unknown {
  if (depth > maxDepth) {
    throw new Error(`Payload nesting exceeds ${maxDepth} levels`);
  }
  if (Array.isArray(value)) {
    return (value as unknown[]).map((entry) => sanitizeNode(entry, maxDepth, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeNode(entry, maxDepth, depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys, and enforcing depth/size limits.
 */
export function sanitizeJson(value: unknown, limits: GuardLimits = DEFAULT_LIMITS): unknown {
  const sanitized = sanitizeNode(value, limits.maxDepth, 0);
  const encoded = JSON.stringify(sanitized) ?? "";
  if (encoded.length > limits.maxBytes) {
    throw new Error(`Request payload exceeds ${limits.maxBytes} bytes`);
  }
  return sanitized;
}

/** Replace every occurrence of a secret in a log/error string. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length === 0) {
      continue;
    }
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

const NULL_BODY_STATUS: ReadonlySet<number> = new Set([101, 204, 205, 304]);

/** Enforce size and nesting limits on an HTTP response before it reaches the SDK. */
export async function guardResponse(response: Response, limits: GuardLimits = DEFAULT_LIMITS): Promise<Response> {
  const text = await response.text();
  if (text.length > limits.maxBytes) {
    throw new Error(`Response body exceeds ${limits.maxBytes} bytes`);
  }
  if (text.length > 0) {
    let parsed: unknown;
    let isJson = true;
    try {
      parsed = JSON.parse(text);
    } catch {
      isJson = false;
    }
    if (isJson) {
      assertDepth(parsed, limits.maxDepth);
    }
  }
  if (NULL_BODY_STATUS.has(response.status)) {
    return new Response(null, { status: response.status, headers: response.headers });
  }
  return new Response(text, { status: response.status, headers: response.headers });
}

/** Fetch signature used by the guards (Web Standard subset). */
export type GuardedFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Wrap a fetch implementation so every response is validated. */
export function guardFetch(fetchImpl: GuardedFetch, limits: GuardLimits = DEFAULT_LIMITS): GuardedFetch {
  return async (input, init) => {
    const response = await fetchImpl(input, init);
    return guardResponse(response, limits);
  };
}

/**
 * Coalesce concurrent callers onto one in-flight task (an OAuth token refresh),
 * releasing the lock as soon as it settles.
 */
export class SingleFlight<T> {
  private readonly task: () => Promise<T>;
  private pending: Promise<T> | null = null;

  constructor(task: () => Promise<T>) {
    this.task = task;
  }

  run(): Promise<T> {
    if (this.pending === null) {
      const started = this.task();
      this.pending = started;
      const clear = (): void => {
        if (this.pending === started) {
          this.pending = null;
        }
      };
      started.then(clear, clear);
    }
    return this.pending;
  }
}
