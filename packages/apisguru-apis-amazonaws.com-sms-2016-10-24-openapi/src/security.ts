/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * They defend against header/CRLF injection, origin override, prototype
 * pollution, oversized or deeply nested payloads, secret leakage in error
 * messages and concurrent token-refresh races.
 */

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** C0 controls plus DEL: never valid inside a header value or a URL. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Headers a caller may never override: they are set by the transport. */
const FORBIDDEN_HEADERS = new Set([
  "host",
  "content-length",
  "connection",
  "transfer-encoding",
  "upgrade",
  "expect",
  "x-amz-target",
]);

/** Keys that would mutate an object's prototype when merged naively. */
const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for any JSON payload. */
export const MAX_JSON_DEPTH = 32;
/** Maximum number of values accepted for any JSON payload. */
export const MAX_JSON_NODES = 20_000;
/** Maximum accepted header value length. */
export const MAX_HEADER_VALUE_LENGTH = 8_192;

/**
 * Masks credential material in free-form text: bearer tokens, AWS access key
 * IDs, session/access/refresh tokens, authorization headers and secret keys.
 */
export function redact(text: string): string {
  return text
    .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{12,}\b/g, "[redacted]")
    .replace(/\b(bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi, "$1[redacted]")
    .replace(
      /\b((?:x-amz-security-token|session[_-]?token|access[_-]?token|refresh[_-]?token|id[_-]?token|authorization|secret[_-]?key)["']?\s*[:=]\s*["']?)[^\s"',;&}]{6,}/gi,
      "$1[redacted]"
    );
}

/**
 * Validates a header name/value pair before it reaches `Headers`.
 *
 * @throws Error on CRLF or control characters, on an invalid name, or when a
 * transport-owned header would be overridden (origin/host injection).
 */
export function assertSafeHeader(name: string, value: string): void {
  if (name.length === 0 || name.length > 256 || !HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${redact(name).slice(0, 64)}`);
  }
  if (CONTROL_CHARS.test(value) || value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error(`Invalid value for header: ${name}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to override the ${name} header`);
  }
}

interface Budget {
  nodes: number;
}

function sanitizeValue(value: unknown, depth: number, budget: Budget): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Input exceeds the maximum nesting depth");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new Error("Input exceeds the maximum number of values");
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item, depth + 1, budget));
  }
  if (value !== null && typeof value === "object") {
    const copy: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      copy[key] = sanitizeValue(item, depth + 1, budget);
    }
    return copy;
  }
  return value;
}

/**
 * Deep-copies a JSON-like value while dropping `__proto__`, `constructor` and
 * `prototype` keys, and rejecting payloads that exceed the depth or node caps.
 */
export function sanitizeJson(value: unknown): unknown {
  return sanitizeValue(value, 0, { nodes: 0 });
}

/**
 * Wraps an async task so concurrent callers share one in-flight execution:
 * the token-refresh mutex that stops parallel refreshes from racing.
 */
export function createSingleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let inFlight: Promise<T> | null = null;
  return (): Promise<T> => {
    if (inFlight !== null) {
      return inFlight;
    }
    const pending = task();
    inFlight = pending;
    const clear = (): void => {
      inFlight = null;
    };
    void pending.then(clear, clear);
    return pending;
  };
}

/** An error that carries transport diagnostics alongside its message. */
export interface DiagnosticError extends Error {
  status?: number;
  body?: unknown;
}

/**
 * Returns an error carrying the same name but with every credential in its
 * message redacted, so transport failures never leak tokens into logs.
 *
 * A numeric `status` (and the already-parsed response `body`) of the original
 * error are kept, so callers can still tell a retryable throttle apart from a
 * permanent rejection after redaction.
 */
export function redactError(error: unknown): unknown {
  if (error instanceof Error) {
    const source = error as DiagnosticError;
    const safe = new Error(redact(error.message)) as DiagnosticError;
    safe.name = error.name;
    if (typeof source.status === "number") {
      safe.status = source.status;
      safe.body = source.body;
    }
    return safe;
  }
  if (typeof error === "string") {
    return new Error(redact(error));
  }
  return new Error("Request failed");
}
