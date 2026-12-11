/**
 * Defensive primitives shared by the SDK client and the MCP server.
 *
 * Every helper is dependency free and operates on plain values so it can be
 * tree-shaken into the gzipped SDK bundle.
 */

/** Object keys that can mutate a prototype chain. */
export const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_SEPARATOR = /%2e|%2f|%5c/i;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const MAX_PATH_PARAM_LENGTH = 256;

/** Reject object keys that could pollute a prototype. */
export function assertSafeKey(key: string): void {
  if (DANGEROUS_KEYS.has(key)) {
    throw new Error(`Unsafe object key rejected: ${key}`);
  }
}

/**
 * Encode a single OpenAPI path parameter.
 *
 * Separators, encoded traversal sequences, dot segments and control
 * characters are rejected before percent-encoding, and dots are encoded so
 * `URL` normalization can never collapse a value into a `..` segment.
 */
export function encodePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control characters are not allowed in path parameter: ${name}`);
  }
  if (ENCODED_SEPARATOR.test(value)) {
    throw new Error(`Encoded path traversal rejected in path parameter: ${name}`);
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error(`Path separators are not allowed in path parameter: ${name}`);
  }
  if (value === "." || value === "..") {
    throw new Error(`Dot segments are not allowed in path parameter: ${name}`);
  }
  return encodeURIComponent(value).replace(/\./g, "%2E");
}

/** Validate a header name and value against CRLF / header injection. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in header value: ${name}`);
  }
}

/** Replace every secret occurrence in a message with a redaction marker. */
export function scrubSecrets(message: string, secrets: readonly string[]): string {
  let scrubbed = message;
  for (const secret of secrets) {
    if (secret.length === 0) {
      continue;
    }
    scrubbed = scrubbed.split(secret).join("[REDACTED]");
  }
  return scrubbed;
}

/** Limits enforced before structured input reaches a parser. */
export interface InputLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

const DEFAULT_LIMITS: InputLimits = {
  maxDepth: 8,
  maxNodes: 512,
  maxStringLength: 4096,
};

/**
 * Reject oversized, deeply nested or prototype-polluting structured input
 * before it is handed to a Zod schema or serialized.
 */
export function assertBoundedInput(input: unknown, limits: InputLimits = DEFAULT_LIMITS): void {
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error("Input exceeds the maximum node count");
    }
    if (depth > limits.maxDepth) {
      throw new Error("Input nesting is too deep");
    }
    if (value === null || value === undefined) {
      return;
    }
    if (typeof value === "string") {
      if (value.length > limits.maxStringLength) {
        throw new Error("Input string exceeds the maximum length");
      }
      return;
    }
    if (typeof value === "number" || typeof value === "boolean") {
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        walk(item, depth + 1);
      }
      return;
    }
    if (typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        assertSafeKey(key);
        walk(item, depth + 1);
      }
      return;
    }
    throw new Error("Unsupported input value");
  };
  walk(input, 0);
}

/**
 * Deep copy a JSON-like value while rejecting prototype-polluting keys so the
 * serialized request body can never carry `__proto__` or `constructor`.
 */
export function sanitizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item));
  }
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, item] of Object.entries(value)) {
      assertSafeKey(key);
      copy[key] = sanitizeJsonValue(item);
    }
    return copy;
  }
  return value;
}

/** One in-flight refresh plus the generation it was started in. */
interface Flight {
  readonly promise: Promise<string>;
  readonly generation: number;
}

/**
 * Single-flight token holder used for OAuth style refreshes.
 *
 * Concurrent callers share one in-flight refresh and a successful token is
 * cached. `invalidate()` (e.g. after a 401) bumps a generation counter: a
 * flight started in an older generation is never joined again and never
 * writes its now-suspect token back into the cache, even if it resolves
 * after a newer refresh.
 */
export class SingleFlightToken {
  private readonly refresh: () => Promise<string>;
  private flight: Flight | null = null;
  private cached: string | null = null;
  private generation = 0;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** Resolve a token, refreshing at most once for concurrent callers. */
  getToken(): Promise<string> {
    if (this.cached !== null) {
      return Promise.resolve(this.cached);
    }
    const current = this.flight;
    if (current !== null && current.generation === this.generation) {
      return current.promise;
    }
    const generation = this.generation;
    const promise = this.refresh().then(
      (token: string) => {
        if (this.generation === generation) {
          this.cached = token;
          this.flight = null;
        }
        return token;
      },
      (error: unknown) => {
        if (this.generation === generation) {
          this.flight = null;
        }
        throw error instanceof Error ? error : new Error("Token refresh failed");
      }
    );
    this.flight = { promise, generation };
    return promise;
  }

  /** Drop the cached token, e.g. after a 401 response. */
  invalidate(): void {
    this.cached = null;
    this.generation += 1;
  }
}
/**
 * Validates a request path before it is joined with the base URL.
 *
 * Rejects control characters, malformed percent-encoding and any dot or
 * separator segment (raw or percent-encoded) that could escape the base path.
 */
export function assertSafeRequestPath(path: string): void {
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new Error("Control characters are not allowed in the request path");
  }
  for (const segment of path.split("/")) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      throw new Error("Malformed percent-encoding in the request path");
    }
    if (/[\u0000-\u001f\u007f]/.test(decoded)) {
      throw new Error("Control characters are not allowed in the request path");
    }
    if (decoded === "." || decoded === ".." || decoded.includes("/") || decoded.includes("\\")) {
      throw new Error("Path traversal is not allowed in the request path");
    }
  }
}
