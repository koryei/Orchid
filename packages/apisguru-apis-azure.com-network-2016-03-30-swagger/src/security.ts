/**
 * Hardened primitives shared by the SDK client and the semantic MCP server.
 *
 * Every helper here is deliberately allocation-light and iterative so that a
 * hostile payload can never blow the stack or spin a backtracking regex.
 */

const BLOCKED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\r\n\0]/;

/** True for keys that can rewrite a prototype when assigned. */
export function isBlockedKey(key: string): boolean {
  return BLOCKED_KEYS.has(key);
}

/** Own enumerable entries of a record, with prototype-polluting keys removed. */
export function safeEntries(record: Record<string, unknown>): [string, unknown][] {
  const out: [string, unknown][] = [];
  for (const key of Object.keys(record)) {
    if (isBlockedKey(key)) continue;
    out.push([key, record[key]]);
  }
  return out;
}

/** Merge records into a fresh object, dropping prototype-polluting keys. */
export function safeMerge(
  ...sources: (Record<string, unknown> | undefined)[]
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    for (const [key, value] of safeEntries(source)) {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Parse and validate a base URL. Rejects credentials in the authority
 * (`https://management.azure.com@evil.test`), non-HTTP schemes and control
 * characters so a caller-supplied origin can never be silently overridden.
 */
export function parseBaseUrl(base: string): URL {
  if (CONTROL_CHARS.test(base)) {
    throw new Error("Invalid control character in base URL");
  }
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not contain credentials (SSRF blocked)");
  }
  if (url.hostname === "") {
    throw new Error("Base URL must include a host");
  }
  return url;
}

/**
 * Validate and percent-encode a single path parameter value.
 *
 * Dot segments, pre-encoded traversal (`%2e%2e`), backslashes, NUL bytes and
 * CRLF are refused outright; anything else is encoded so that `/` becomes
 * `%2F` and can never escape its segment.
 */
export function encodeSegmentValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Path segment must not be empty");
  }
  if (CONTROL_CHARS.test(value) || value.includes("\\")) {
    throw new Error("Invalid control character in path segment");
  }
  if (value === "." || value === ".." || /^\.\.(?:[%/]|$)/.test(value)) {
    throw new Error("Path traversal segment rejected");
  }
  if (/^%2e%2e?$/i.test(value) || /%2e%2e%2f|%2f%2e%2e/i.test(value)) {
    throw new Error("Encoded path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Reject CRLF / NUL injection in a header name or value. */
export function sanitizeHeader(name: string, value: string): string {
  if (CONTROL_CHARS.test(name) || CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Replace every occurrence of a secret with `[REDACTED]`. */
export function redactSecrets(text: string, secrets: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}

/** Hard limits applied to untrusted JSON payloads. */
export interface JsonBounds {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxString: number;
}

/** Default bounds for request bodies and MCP tool input. */
export const DEFAULT_JSON_BOUNDS: JsonBounds = { maxDepth: 32, maxNodes: 10_000, maxString: 65_536 };

/**
 * Iteratively check that a value is JSON-shaped and within bounds.
 * Never recurses, so a 100k-deep payload is rejected in linear time.
 */
export function isBoundedJson(value: unknown, bounds: JsonBounds): boolean {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) break;
    nodes += 1;
    if (nodes > bounds.maxNodes) return false;
    const current = item.value;
    if (typeof current === "string") {
      if (current.length > bounds.maxString) return false;
      continue;
    }
    if (current === null || typeof current === "number" || typeof current === "boolean") continue;
    if (typeof current !== "object") return false;
    if (item.depth >= bounds.maxDepth) return false;
    for (const [key, child] of safeEntries(current as Record<string, unknown>)) {
      if (key.length > 256) return false;
      stack.push({ value: child, depth: item.depth + 1 });
    }
  }
  return true;
}

/**
 * Single-flight wrapper: concurrent callers share one in-flight task, and a
 * settled task is dropped so a later call can start a fresh one. This is what
 * turns a thundering herd of 401s into exactly one OAuth token refresh.
 */
export class SingleFlight<T> {
  private pending: Promise<T> | null = null;

  private readonly task: () => Promise<T>;

  constructor(task: () => Promise<T>) {
    this.task = task;
  }

  run(): Promise<T> {
    if (this.pending !== null) return this.pending;
    const started = Promise.resolve().then(() => this.task());
    const shared = started.finally(() => {
      this.pending = null;
    });
    this.pending = shared;
    return shared;
  }
}
