/**
 * Hardening helpers shared by the Route 53 SDK transport and the MCP server.
 *
 * These guard the trust boundary between untrusted input (path parameters,
 * query values, JSON bodies, tool payloads, headers) and the request that is
 * actually sent: unsafe keys, hostile headers, oversized or deeply nested
 * payloads, and secrets that must never end up in an error message.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 9110 field-name token. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** C0 controls, DEL and NUL: never valid inside a header value. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Returns true for object keys that could rewrite a prototype chain. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/**
 * Rejects `__proto__`, `constructor` and `prototype` keys so parsed JSON can
 * never mutate a prototype.
 *
 * @throws Error when the key is unsafe.
 */
export function assertSafeKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Refusing unsafe object key: ${key}`);
  }
}

/**
 * Validates one header name/value pair, refusing CRLF/NUL injection,
 * non-token names and prototype-polluting names.
 *
 * @throws Error when the header is unsafe.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name) || isUnsafeKey(name.toLowerCase())) {
    throw new Error("Unsafe header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
}

/**
 * Validates and copies a header bag.
 *
 * @throws Error when a header name or value is unsafe.
 */
export function assertSafeHeaders(headers: Record<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, value);
    Object.defineProperty(out, name, {
      value,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  }
  return out;
}

/** Bounds applied to untrusted structured payloads. */
export interface StructureLimits {
  maxDepth?: number;
  maxNodes?: number;
  maxString?: number;
}

/**
 * Walks a value once and rejects prototype-polluting keys, excessive nesting
 * depth, excessive node counts and oversized strings. Iterative on purpose so
 * a hostile payload cannot exhaust the call stack.
 *
 * @throws Error when a limit or key rule is violated.
 */
export function assertSafeStructure(value: unknown, limits: StructureLimits = {}): void {
  const maxDepth = limits.maxDepth ?? 16;
  const maxNodes = limits.maxNodes ?? 5000;
  const maxString = limits.maxString ?? 200_000;
  const stack: Array<readonly [unknown, number]> = [[value, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const [node, depth] = entry;
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Input exceeds the maximum node count");
    }
    if (depth > maxDepth) {
      throw new Error("Input exceeds the maximum nesting depth");
    }
    if (typeof node === "string") {
      if (node.length > maxString) {
        throw new Error("Input string exceeds the maximum length");
      }
      continue;
    }
    if (typeof node !== "object" || node === null) {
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
      assertSafeKey(key);
      stack.push([record[key], depth + 1]);
    }
  }
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [redacted]"],
  [/eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}/g, "[redacted-jwt]"],
  [/(?:AKIA|ASIA)[0-9A-Z]{16}/g, "[redacted-aws-key]"],
  [/([?&](?:token|access_token|api_key|apikey|secret|sig|signature|x-amz-security-token)=)[^&\s#]+/gi, "$1[redacted]"],
  [/((?:authorization|cookie|x-amz-security-token|x-api-key)\s*:\s*)[^\s,;]+/gi, "$1[redacted]"],
];

/**
 * Removes known secret values and token-shaped substrings from a message
 * before it can reach a log or an error.
 */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Renders an unknown thrown value as a redacted, log-safe string. */
export function describeError(error: unknown): string {
  if (error instanceof Error) {
    return redactSecrets(`${error.name}: ${error.message}`);
  }
  return redactSecrets(String(error));
}

/**
 * Collapses concurrent calls into one execution.
 *
 * This is what makes a token refresh race-safe: eight callers that notice an
 * expired token at the same moment share one refresh instead of eight, so the
 * provider is never hit concurrently and the last writer cannot clobber a
 * newer token.
 */
export class SingleFlight<T> {
  private inFlight: Promise<T> | null = null;

  /** Runs `task` now, or joins the run already in progress. */
  run(task: () => Promise<T>): Promise<T> {
    const current = this.inFlight;
    if (current !== null) {
      return current;
    }
    const started = task().finally(() => {
      this.inFlight = null;
    });
    this.inFlight = started;
    return started;
  }
}
