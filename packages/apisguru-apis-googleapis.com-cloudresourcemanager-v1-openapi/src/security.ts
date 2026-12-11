/**
 * Hardening primitives shared by the SDK client and the MCP server: header,
 * path and query sanitisation, JSON payload guards, secret redaction and a
 * single-flight token refresher.
 */

/** Raised when untrusted input would escape its intended context. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

const FORBIDDEN_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const QUERY_KEY = /^[$.A-Za-z0-9_-]{1,64}$/;
const MAX_JSON_DEPTH = 12;
const MAX_JSON_NODES = 4096;
const MAX_KEY_LENGTH = 256;

/** True for keys that could rewrite an object's prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.includes(key);
}

/** Reject header names that could smuggle a second header. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("Invalid header name");
  }
  return name;
}

/** Reject CR/LF and control characters in header values. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encodes one path parameter. Resource names in this API legitimately contain
 * slashes (`projects/123`, `liens/abc`), so every segment is encoded
 * individually while `.`, `..`, empty segments and pre-encoded escapes stay
 * rejected.
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new SecurityError("Empty path parameter");
  }
  if (raw.includes("\\") || /%2e|%2f|%5c|%00/i.test(raw) || CONTROL_CHARS.test(raw)) {
    throw new SecurityError(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0 || segment === "." || segment === "..") {
        throw new SecurityError(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment).replace(/:/g, "%3A");
    })
    .join("/");
}

/** Reject query keys that are malformed or could pollute a prototype. */
export function sanitizeQueryKey(key: string): string {
  if (isForbiddenKey(key) || !QUERY_KEY.test(key)) {
    throw new SecurityError(`Unsafe query parameter: ${key}`);
  }
  return key;
}

/** Reject control characters in query values (header splitting, log forging). */
export function sanitizeQueryValue(key: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Unsafe query value: ${key}`);
  }
  return value;
}

interface Budget {
  nodes: number;
}

function walkJson(value: unknown, depth: number, budget: Budget): void {
  budget.nodes += 1;
  if (budget.nodes > MAX_JSON_NODES) {
    throw new SecurityError("JSON payload too large");
  }
  if (depth > MAX_JSON_DEPTH) {
    throw new SecurityError("JSON payload nested too deeply");
  }
  if (Array.isArray(value)) {
    for (const item of value as readonly unknown[]) {
      walkJson(item, depth + 1, budget);
    }
    return;
  }
  if (typeof value === "object" && value !== null) {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isForbiddenKey(key)) {
        throw new SecurityError(`Unsafe JSON key: ${key}`);
      }
      if (key.length > MAX_KEY_LENGTH) {
        throw new SecurityError("JSON key too long");
      }
      walkJson(record[key], depth + 1, budget);
    }
  }
}

/** Reject prototype-polluting keys, oversized payloads and deep nesting. */
export function assertSafeJson(value: unknown): void {
  walkJson(value, 0, { nodes: 0 });
}

const SECRET_PATTERN =
  /((?:access|oauth|id|refresh)_token|api_key|\bkey|authorization)(=|%3D|:\s*)[^&\s"']{4,}/gi;

/** Replace known secrets and credential-looking pairs in free text. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out.replace(SECRET_PATTERN, "$1$2[REDACTED]");
}

/** Redact secrets from an error message, preserving the original when clean. */
export function redactError(error: unknown, secrets: readonly string[] = []): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecrets(error.message, secrets);
  if (message === error.message) {
    return error;
  }
  const clone = new Error(message);
  clone.name = error.name;
  return clone;
}

/** Deep copy of a value with every secret occurrence redacted. */
export function redactValue(value: unknown, secrets: readonly string[] = []): unknown {
  if (typeof value === "string") {
    return redactSecrets(value, secrets);
  }
  if (Array.isArray(value)) {
    return (value as readonly unknown[]).map((item) => redactValue(item, secrets));
  }
  if (typeof value === "object" && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      out[key] = redactValue(item, secrets);
    }
    return out;
  }
  return value;
}

/**
 * Single-flight credential holder: concurrent callers share at most one
 * in-flight refresh, so a burst of requests cannot race the token endpoint.
 */
export class TokenRefresher {
  private current: string | undefined;
  private pending: Promise<string> | undefined;
  private readonly provider: () => Promise<string>;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  /** Last resolved token, if any. */
  peek(): string | undefined {
    return this.current;
  }

  /** Resolve the token, forcing a refresh when `force` is true. */
  async get(force = false): Promise<string> {
    if (!force && this.current !== undefined) {
      return this.current;
    }
    if (this.pending === undefined) {
      this.pending = this.provider().then(
        (token) => {
          this.current = token;
          this.pending = undefined;
          return token;
        },
        (error: unknown) => {
          this.pending = undefined;
          throw error;
        }
      );
    }
    return this.pending;
  }
}
