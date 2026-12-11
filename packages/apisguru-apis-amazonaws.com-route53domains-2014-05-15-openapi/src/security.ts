/**
 * Hostile-input hardening shared by the SDK client, the MCP server and the
 * URL/query helpers.
 *
 * Everything here refuses or neutralises input instead of trusting it:
 * header injection, prototype pollution, oversized or deeply nested payloads,
 * credential leakage into error surfaces, and concurrent credential refresh
 * storms.
 */

/** Keys that must never be copied into a fresh object. */
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Hop-by-hop headers a caller may not override. */
const FORBIDDEN_HEADER_NAMES: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "upgrade",
  "expect",
  "te",
  "trailer",
]);

/** RFC 7230 token characters. */
const HEADER_NAME_PATTERN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** C0 control characters plus DEL; CR/LF are the header-injection carriers. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Header names whose values are treated as credentials when redacting. */
const SECRET_HEADER_PATTERN = /authorization|cookie|token|secret|password|credential|api-key|apikey/i;

/** Bounds applied to untrusted JSON before it is parsed or serialised. */
export interface JsonLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxStringLength: number;
}

/** Conservative defaults that still allow every documented request shape. */
export const DEFAULT_JSON_LIMITS: JsonLimits = {
  maxDepth: 16,
  maxNodes: 5000,
  maxStringLength: 65536,
};

/** True when `key` could rewrite an object prototype. */
export function isDangerousKey(key: string): boolean {
  return DANGEROUS_KEYS.has(key);
}

/**
 * Validates one header name/value pair.
 *
 * @throws Error when the name is not an RFC 7230 token or either part carries
 * a control character (CRLF injection).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME_PATTERN.test(name) || CONTROL_CHARS.test(name)) {
    throw new Error("Refusing to send a header with an unsafe name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Refusing to send a header with an unsafe value");
  }
}

/**
 * Copies caller headers, dropping forbidden hop-by-hop and prototype keys and
 * refusing CRLF-injected names or values.
 */
export function sanitizeHeaders(headers?: Record<string, string> | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (headers === undefined || headers === null) {
    return out;
  }
  for (const [name, raw] of Object.entries(headers)) {
    const lower = name.toLowerCase();
    if (DANGEROUS_KEYS.has(lower) || FORBIDDEN_HEADER_NAMES.has(lower)) {
      continue;
    }
    const value = String(raw);
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Walks `value` iteratively and rejects payloads that are too deep, too large
 * or too string-heavy for bounded work. Iterative so a hostile deep payload
 * cannot exhaust the call stack.
 */
export function assertJsonWithinLimits(
  value: unknown,
  limits: JsonLimits = DEFAULT_JSON_LIMITS
): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    const node = item.node;
    if (node === null || node === undefined) {
      continue;
    }
    nodes += 1;
    if (nodes > limits.maxNodes) {
      throw new Error("Input payload exceeds the maximum node count");
    }
    if (item.depth > limits.maxDepth) {
      throw new Error("Input payload exceeds the maximum nesting depth");
    }
    if (typeof node === "string") {
      if (node.length > limits.maxStringLength) {
        throw new Error("Input payload exceeds the maximum string length");
      }
      continue;
    }
    if (typeof node === "number" || typeof node === "boolean") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
      continue;
    }
    if (typeof node === "object") {
      for (const child of Object.values(node as Record<string, unknown>)) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
      continue;
    }
    throw new Error("Input payload contains a value that is not JSON serialisable");
  }
}

function cloneJson(value: unknown, depth: number, limits: JsonLimits): unknown {
  if (depth > limits.maxDepth) {
    throw new Error("Input payload exceeds the maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneJson(item, depth + 1, limits));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (isDangerousKey(key)) {
      continue;
    }
    out[key] = cloneJson(item, depth + 1, limits);
  }
  return out;
}

/**
 * Bounds-checks and deep-copies a payload, dropping `__proto__`,
 * `constructor` and `prototype` keys so hostile JSON cannot pollute any
 * prototype once serialised.
 */
export function sanitizeJson(value: unknown, limits: JsonLimits = DEFAULT_JSON_LIMITS): unknown {
  assertJsonWithinLimits(value, limits);
  return cloneJson(value, 0, limits);
}

/** Header values that must never appear in an error message, code or body. */
export function collectSecrets(headers: Record<string, string>): string[] {
  const secrets: string[] = [];
  for (const [name, value] of Object.entries(headers)) {
    if (SECRET_HEADER_PATTERN.test(name) && value.length >= 4) {
      secrets.push(value);
    }
  }
  return secrets;
}

/** Replaces every occurrence of each secret in `text`. */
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

/** Recursively redacts secrets from a response body before it is surfaced. */
export function redactJson(value: unknown, secrets: readonly string[], depth = 0): unknown {
  if (depth > 32) {
    return "[redacted]";
  }
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactJson(item, secrets, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isDangerousKey(key)) {
        continue;
      }
      out[key] = redactJson(item, secrets, depth + 1);
    }
    return out;
  }
  return value;
}

/** Supplies a credential, usually after an out-of-band refresh. */
export type CredentialProvider = () => Promise<string>;

/**
 * Credential cache with single-flight refresh.
 *
 * Concurrent callers share exactly one in-flight refresh, and an invalidation
 * storm from many simultaneous 401/403 responses collapses into a single
 * re-fetch instead of one refresh per failed request.
 */
export class SingleFlightCredentials {
  private readonly provider: CredentialProvider;
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;
  private generation = 0;
  private providerCalls = 0;

  constructor(provider: CredentialProvider) {
    this.provider = provider;
  }

  /** Current cache generation, captured by callers before a request. */
  get generationId(): number {
    return this.generation;
  }

  /** Number of times the provider was actually invoked. */
  get calls(): number {
    return this.providerCalls;
  }

  /** Returns the cached credential or joins the single in-flight refresh. */
  async get(): Promise<string> {
    if (this.cached !== null) {
      return this.cached;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const generation = this.generation;
    this.providerCalls += 1;
    const pending = (async (): Promise<string> => {
      try {
        return await this.provider();
      } catch {
        throw new Error("credential refresh failed");
      }
    })();
    this.inflight = pending;
    try {
      const token = await pending;
      if (generation === this.generation) {
        this.cached = token;
      }
      return token;
    } finally {
      if (this.inflight === pending) {
        this.inflight = null;
      }
    }
  }

  /**
   * Drops the cached credential. When `generation` is given the call is a
   * no-op unless it still matches, so N concurrent failures trigger one
   * refresh rather than N.
   */
  invalidate(generation?: number): void {
    if (generation !== undefined && generation !== this.generation) {
      return;
    }
    this.generation += 1;
    this.cached = null;
    this.inflight = null;
  }
}
