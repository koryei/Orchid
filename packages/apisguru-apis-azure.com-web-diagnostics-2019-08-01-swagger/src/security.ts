/**
 * Defensive helpers shared by the Diagnostics SDK client and the MCP server:
 * origin pinning, path-parameter sanitising, header hardening,
 * prototype-pollution stripping, secret redaction and single-flight token refresh.
 */

/** Keys that must never reach a parsed payload, a query string or a tool input. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum accepted JSON nesting depth for response payloads and tool inputs. */
export const MAX_JSON_DEPTH = 32;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const DOT_SEGMENT = /(?:^|[\/\\])\.{1,2}(?:[\/\\]|$)/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
]);

/**
 * Encode one path parameter, refusing values that could escape their segment
 * (`..`, `../`, encoded slashes, NUL/newline bytes) or blow up the URL length.
 */
export function sanitizePathParam(name: string, value: string): string {
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  if (DOT_SEGMENT.test(value) || ENCODED_TRAVERSAL.test(value)) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name and refuse hop-by-hop / authority-overriding headers. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Header not allowed: ${name}`);
  }
  return name;
}

/** Refuse header values carrying CR/LF or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Strip every bearer credential and every known secret from a message. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]");
}

/** Safe, redacted message for an unknown thrown value. */
export function safeErrorMessage(error: unknown, secrets: readonly string[] = []): string {
  const raw = error instanceof Error ? error.message : "Request failed";
  return redactSecrets(raw, secrets);
}

/** Throw when a key could pollute an object prototype. */
export function assertSafeKey(key: string): void {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Forbidden key: ${key}`);
  }
}

/**
 * Deep copy a JSON value while dropping `__proto__`, `constructor` and
 * `prototype` keys, and refuse payloads nested beyond {@link MAX_JSON_DEPTH}.
 */
export function sanitizeJsonValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nested too deeply");
  }
  if (Array.isArray(value)) {
    const items: unknown[] = [];
    for (const item of value) {
      items.push(sanitizeJsonValue(item, depth + 1));
    }
    return items;
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJsonValue(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/**
 * Single-flight token refresh gate.
 *
 * Concurrent callers share one in-flight refresh, a stale refresh that was
 * invalidated while running is never cached, and refresh failures are surfaced
 * with the token redacted.
 */
export class TokenRefreshGate {
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;
  private version = 0;

  /** Resolve a token, running `provider` at most once for concurrent callers. */
  async token(provider: () => Promise<string>): Promise<string> {
    if (this.cached !== null) {
      return this.cached;
    }
    if (this.inflight !== null) {
      return this.inflight;
    }
    const version = this.version;
    const pending = provider().then(
      (value) => {
        if (this.version === version) {
          this.cached = value;
          this.inflight = null;
        }
        return value;
      },
      (error: unknown) => {
        if (this.version === version) {
          this.inflight = null;
        }
        throw new Error(safeErrorMessage(error, this.cached === null ? [] : [this.cached]));
      }
    );
    this.inflight = pending;
    return pending;
  }

  /** Drop the cached token so the next call refreshes again. */
  invalidate(): void {
    this.version += 1;
    this.cached = null;
    this.inflight = null;
  }
}
