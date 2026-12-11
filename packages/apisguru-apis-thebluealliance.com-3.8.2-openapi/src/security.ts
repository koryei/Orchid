/**
 * Hostile-input hardening primitives for the Blue Alliance SDK.
 *
 * Every helper treats its argument as untrusted: path parameters, header
 * values, payloads and OAuth tokens all come from callers or from the wire.
 */

/** Header names that are managed by the transport itself and may never be overridden. */
const RESERVED_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
  "te:",
  "trailer",
  "proxy-authorization",
]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Control characters (including CR/LF/NUL) that enable header injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/** Percent-encoded traversal, separator and dot sequences. */
const ENCODED_DANGER = /%(?:2e|2f|5c|00|0d|0a)/i;

/** Absolute URL or authority prefix used for origin override attacks. */
const ABSOLUTE_URL = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//;

/** Anything that could climb out of the intended path segment. */
const TRAVERSAL = /\.\.|[/\\]/;

/** Maximum accepted path parameter length. */
export const MAX_PATH_PARAM = 256;

/** Maximum accepted header value length. */
export const MAX_HEADER_VALUE = 1024;

/** Maximum accepted JSON payload length (characters). */
export const MAX_PAYLOAD_CHARS = 1_000_000;

/** Maximum accepted JSON nesting depth. */
export const MAX_JSON_DEPTH = 64;

/** Object keys that can mutate a prototype chain. */
const POLLUTED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Thrown when untrusted input fails a hardening check. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/**
 * Validate and percent-encode a single path parameter.
 *
 * Rejects traversal (`..`, `%2e%2e`), encoded or literal separators,
 * absolute URLs (origin override), control characters and oversized values.
 */
export function sanitizePathParam(value: string | number): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new SecurityError("Path parameter must be a finite number");
    }
    return encodeURIComponent(String(value));
  }
  const raw = String(value);
  if (raw.length === 0) {
    throw new SecurityError("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM) {
    throw new SecurityError("Path parameter too long");
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new SecurityError("Control character in path parameter");
  }
  if (ENCODED_DANGER.test(raw)) {
    throw new SecurityError("Encoded traversal sequence in path parameter");
  }
  if (ABSOLUTE_URL.test(raw)) {
    throw new SecurityError("Absolute URL in path parameter (origin override blocked)");
  }
  if (TRAVERSAL.test(raw)) {
    throw new SecurityError("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Validate a header name against the RFC 7230 token grammar and the reserved list. */
export function sanitizeHeaderName(name: string): string {
  const trimmed = name.trim();
  if (!HEADER_NAME.test(trimmed)) {
    throw new SecurityError("Invalid header name");
  }
  if (RESERVED_HEADERS.has(trimmed.toLowerCase())) {
    throw new SecurityError("Reserved header cannot be overridden");
  }
  return trimmed;
}

/** Reject CR/LF and other control characters inside a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (value.length > MAX_HEADER_VALUE) {
    throw new SecurityError("Header value too long");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Recursively reject prototype-polluting keys and measure JSON depth.
 *
 * Both checks run in one traversal so a deeply nested payload cannot slip
 * past the depth limit while the key scan is still walking it.
 */
export function assertSafeJson(value: unknown, limit: number = MAX_JSON_DEPTH): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { node, depth } = entry;
    if (depth > limit) {
      throw new SecurityError("JSON payload nesting too deep");
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const key of Object.keys(node)) {
        if (POLLUTED_KEYS.has(key)) {
          throw new SecurityError(`Prototype pollution key blocked: ${key}`);
        }
        stack.push({ node: (node as Record<string, unknown>)[key], depth: depth + 1 });
      }
    }
  }
}

/** Strip prototype-polluting keys from a record instead of throwing. */
export function stripPollutedKeys(value: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (POLLUTED_KEYS.has(key)) {
      continue;
    }
    clean[key] = entry;
  }
  return clean;
}

/**
 * Parse untrusted JSON with size, depth and prototype-pollution guards.
 *
 * `JSON.parse` itself creates a `__proto__` own property rather than mutating
 * the prototype, so the parsed value is scanned before being handed back.
 */
export function parseGuardedJson(text: string): unknown {
  if (text.length > MAX_PAYLOAD_CHARS) {
    throw new SecurityError("JSON payload too large");
  }
  const parsed: unknown = JSON.parse(text);
  assertSafeJson(parsed);
  return parsed;
}

/** Redact a secret from arbitrary text before it reaches an error message or log. */
export function redact(text: string, secret: string | undefined): string {
  if (!secret || secret.length < 4) {
    return text;
  }
  return text.split(secret).join("[REDACTED]");
}

/** Describe an auth header for diagnostics without ever exposing the token. */
export function maskToken(token: string | undefined): string {
  if (!token) {
    return "<none>";
  }
  return `<redacted:${token.length}>`;
}

/**
 * Single-flight lock used to serialise concurrent OAuth/token refreshes.
 *
 * A second caller that arrives while a refresh is in flight receives the very
 * same promise, so at most one refresh ever runs at a time.
 */
export class RefreshMutex {
  private inFlight: Promise<string> | undefined;
  private generation = 0;

  /** Number of refreshes that actually executed (concurrent callers share one). */
  get runs(): number {
    return this.generation;
  }

  /** Run `refresh` once for all concurrent callers, then release the lock. */
  run(refresh: () => Promise<string>): Promise<string> {
    if (this.inFlight) {
      return this.inFlight;
    }
    this.generation += 1;
    const next = refresh().finally(() => {
      this.inFlight = undefined;
    });
    this.inFlight = next;
    return next;
  }
}
