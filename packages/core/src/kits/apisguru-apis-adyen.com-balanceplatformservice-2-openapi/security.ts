/**
 * Hostile-input hardening shared by the SDK client and the semantic MCP server.
 *
 * This module is intentionally zero-dependency: the SDK client bundles it, so
 * it must never pull a runtime package into the `< 15 KB` gzipped payload.
 */

/** Keys that can mutate object prototypes when merged into plain objects. */
export const FORBIDDEN_JSON_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Maximum nesting depth accepted for JSON request payloads. */
export const MAX_JSON_DEPTH = 16;

/** Maximum number of nodes accepted for JSON request payloads. */
export const MAX_JSON_NODES = 5_000;

/** Maximum serialized size accepted for one MCP tool input, in bytes. */
export const MAX_INPUT_BYTES = 256 * 1024;

/** Maximum length accepted for a single string value. */
export const MAX_STRING_LENGTH = 64 * 1024;

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;

const SENSITIVE_QUERY_KEY =
  /(?:key|token|secret|password|passwd|auth|credential|signature|pin|session)/i;

/** Limits applied by {@link findHostileInput}. */
export interface HardeningLimits {
  readonly maxBytes: number;
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/** Default limits: generous for real Adyen payloads, hostile to denial-of-service inputs. */
export const DEFAULT_HARDENING_LIMITS: HardeningLimits = {
  maxBytes: MAX_INPUT_BYTES,
  maxDepth: MAX_JSON_DEPTH,
  maxNodes: MAX_JSON_NODES,
  maxStringLength: MAX_STRING_LENGTH,
};

/** Validates a header name and value before they reach the network stack. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name).slice(0, 40)}`);
  }
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error(`Invalid header value for ${name}`);
  }
}

/** Rejects path parameter values that could traverse outside the endpoint path. */
export function assertSafePathParam(name: string, value: string): void {
  if (CONTROL_CHARACTER_PATTERN.test(value)) {
    throw new Error(`Invalid path parameter "${name}"`);
  }
  if (/\.\./.test(value) || /%2e|%5c|%00/i.test(value) || value.includes("\\")) {
    throw new Error(`Unsafe path parameter "${name}"`);
  }
}

/**
 * Returns a deep copy of `value` without prototype-polluting keys while
 * rejecting payloads that are nested or large enough to exhaust the stack.
 */
export function sanitizeJsonValue(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: MAX_JSON_NODES }
): unknown {
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("JSON payload exceeds the maximum node count");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds the maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeJsonValue(item, depth + 1, budget));
  }
  const source = value as Record<string, unknown>;
  const copy: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(source)) {
    if (FORBIDDEN_JSON_KEYS.has(key)) {
      continue;
    }
    copy[key] = sanitizeJsonValue(entry, depth + 1, budget);
  }
  return copy;
}

/** Removes credential-looking query values before a URL reaches an error message. */
export function redactUrl(input: string): string {
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return "[invalid url]";
  }
  for (const key of [...parsed.searchParams.keys()]) {
    if (SENSITIVE_QUERY_KEY.test(key)) {
      parsed.searchParams.set(key, "[redacted]");
    }
  }
  return parsed.toString();
}

/** Single-flight access token source that collapses concurrent refreshes. */
export class TokenRefresher {
  private readonly source: () => Promise<string>;
  private readonly ttlMs: number;
  private pending: Promise<string> | null = null;
  private cached: string | null = null;
  private expiresAt = 0;

  constructor(source: () => Promise<string>, ttlMs = 60_000) {
    this.source = source;
    this.ttlMs = ttlMs;
  }

  /** Returns a valid token, sharing one in-flight refresh between callers. */
  getToken(): Promise<string> {
    if (this.cached !== null && Date.now() < this.expiresAt) {
      return Promise.resolve(this.cached);
    }
    if (this.pending === null) {
      this.pending = this.source()
        .then((token) => {
          this.cached = token;
          this.expiresAt = Date.now() + this.ttlMs;
          return token;
        })
        .finally(() => {
          this.pending = null;
        });
    }
    return this.pending;
  }

  /** Drops the cached token so the next caller refreshes it. */
  invalidate(): void {
    this.cached = null;
    this.expiresAt = 0;
  }
}

/** Measures the serialized size of `value`, or `null` when it is not JSON. */
export function jsonByteLength(value: unknown): number | null {
  try {
    const serialized = JSON.stringify(value);
    return serialized === undefined ? 0 : serialized.length;
  } catch {
    return null;
  }
}

function inspect(value: unknown, limits: HardeningLimits): string | null {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop() as { value: unknown; depth: number };
    nodes += 1;
    if (nodes > limits.maxNodes) {
      return "Input exceeds the maximum node count";
    }
    if (item.depth > limits.maxDepth) {
      return "Input exceeds the maximum nesting depth";
    }
    if (typeof item.value === "string" && item.value.length > limits.maxStringLength) {
      return "Input contains an oversized string";
    }
    if (item.value === null || typeof item.value !== "object") {
      continue;
    }
    if (Array.isArray(item.value)) {
      for (const entry of item.value) {
        stack.push({ value: entry, depth: item.depth + 1 });
      }
      continue;
    }
    for (const [key, entry] of Object.entries(item.value as Record<string, unknown>)) {
      if (FORBIDDEN_JSON_KEYS.has(key)) {
        return `Input contains a forbidden key: ${key}`;
      }
      stack.push({ value: entry, depth: item.depth + 1 });
    }
  }
  return null;
}

/** Returns the reason `value` is hostile, or `null` when it is acceptable. */
export function findHostileInput(
  value: unknown,
  limits: HardeningLimits = DEFAULT_HARDENING_LIMITS
): string | null {
  const size = jsonByteLength(value);
  if (size === null) {
    return "Input must be JSON-serializable";
  }
  if (size > limits.maxBytes) {
    return "Input exceeds the maximum payload size";
  }
  return inspect(value, limits);
}
