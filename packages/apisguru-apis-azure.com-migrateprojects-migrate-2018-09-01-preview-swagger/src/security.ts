/**
 * Hostile-input hardening helpers shared by the hardened SDK client and the
 * hardened MCP server. Every helper is pure and throws on hostile input.
 */

/** Longest accepted single path segment. */
const MAX_SEGMENT_LENGTH = 512;

/** Keys that can poison an object prototype when merged into a target. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Limits applied while walking an untrusted JSON-like payload. */
export interface PayloadLimits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxStringLength?: number;
}

/** Defaults sized for MCP tool arguments. */
export const DEFAULT_LIMITS: Required<PayloadLimits> = {
  maxDepth: 24,
  maxNodes: 5_000,
  maxStringLength: 8_192,
};

/** Removes credentials, bearer tokens and long opaque secrets from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]")
    .replace(/\b(sig|token|key|secret|password|sas)=([^&;\s"']+)/gi, "$1=[redacted]")
    .replace(/[A-Za-z0-9_-]{32,}/g, "[redacted]");
}

/** True when the value carries a path separator, traversal or control byte. */
function isHostileSegment(value: string): boolean {
  if (value === "." || value === "..") {
    return true;
  }
  if (value.includes("..") || value.includes("/") || value.includes("\\")) {
    return true;
  }
  return /[\u0000-\u001f\u007f]/.test(value);
}

/** Decodes percent escapes repeatedly so double-encoded payloads are visible. */
function decodeStages(value: string): readonly string[] {
  const stages: string[] = [value];
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return stages;
    }
    if (next === current) {
      return stages;
    }
    stages.push(next);
    current = next;
  }
  return stages;
}

/**
 * Validates a path parameter, refusing traversal (`../`, `%2e%2e`), encoded
 * separators (`%2f`, `%5c`), NUL bytes, control characters and oversized values.
 * Returns the value URL-encoded exactly once.
 */
export function sanitizePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0 || raw.length > MAX_SEGMENT_LENGTH) {
    throw new Error("Invalid path parameter length");
  }
  for (const stage of decodeStages(raw)) {
    if (isHostileSegment(stage)) {
      throw new Error(`Unsafe path parameter: ${redactSecrets(raw)}`);
    }
  }
  return encodeURIComponent(raw);
}

/** Validates only, leaving the original value for the caller to encode. */
export function assertSafePathSegment(value: string | number | boolean): void {
  sanitizePathSegment(value);
}

/** Refuses CRLF, NUL and other control characters in a header name or value. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (value.length > 8_192) {
    throw new Error("Header value too long");
  }
  if (/[\r\n]/.test(value) || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
}

/** Refuses absolute URLs, protocol-relative paths and backslash smuggling. */
export function assertRelativePath(path: string): void {
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(path)) {
    throw new Error("Refusing absolute URL in endpoint path");
  }
  if (path.startsWith("//") || path.includes("\\")) {
    throw new Error("Refusing foreign origin path");
  }
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("Refusing control characters in endpoint path");
  }
}

/** Parses and validates the API root: http(s) only, no embedded credentials. */
export function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Refusing credentials embedded in the base URL");
  }
  return url;
}

/**
 * Iteratively walks an untrusted payload, refusing prototype-poisoning keys,
 * excessive nesting depth, excessive node counts and oversized strings.
 * Iterative on purpose: a recursive walk would itself blow the stack.
 */
export function assertSafeJson(value: unknown, limits: PayloadLimits = {}): void {
  const maxDepth = limits.maxDepth ?? DEFAULT_LIMITS.maxDepth;
  const maxNodes = limits.maxNodes ?? DEFAULT_LIMITS.maxNodes;
  const maxStringLength = limits.maxStringLength ?? DEFAULT_LIMITS.maxStringLength;
  const stack: Array<readonly [unknown, number]> = [[value, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      return;
    }
    const [node, depth] = entry;
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Payload rejected: too many values");
    }
    if (depth > maxDepth) {
      throw new Error("Payload rejected: nesting too deep");
    }
    if (typeof node === "string") {
      if (node.length > maxStringLength) {
        throw new Error("Payload rejected: string too long");
      }
      continue;
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push([item, depth + 1]);
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Payload rejected: forbidden key "${key}"`);
      }
      stack.push([record[key], depth + 1]);
    }
  }
}

/** True when the key may not be merged into a target object. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Deduplicates concurrent token refreshes so only one refresh is in flight. */
export class ConcurrentTokenDedupe {
  private inflight: Promise<string> | null = null;

  /** Runs the provider, sharing the pending refresh with concurrent callers. */
  run(provider: () => string | Promise<string>): Promise<string> {
    if (this.inflight !== null) {
      return this.inflight;
    }
    const pending = Promise.resolve()
      .then(() => provider())
      .finally(() => {
        this.inflight = null;
      });
    this.inflight = pending;
    return pending;
  }
}
