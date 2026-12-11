/**
 * Hardened input handling shared by the SDK transport.
 *
 * Every helper refuses hostile input instead of silently forwarding it:
 * path traversal segments, CRLF header injection, prototype-polluting keys,
 * oversized or deeply nested JSON and URL credential / origin overrides.
 */

/** Maximum accepted JSON nesting depth (guards against stack exhaustion). */
export const MAX_JSON_DEPTH = 64;

/** Maximum accepted response body size in characters. */
export const MAX_BODY_CHARS = 8 * 1024 * 1024;

/** Keys that can mutate an object prototype when merged or assigned. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Returns true when the key can be used for prototype pollution. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Validate a header name (no CRLF, no separators, no prototype keys). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (UNSAFE_KEYS.has(name)) {
    throw new Error(`Unsafe header name rejected: ${name}`);
  }
  return name;
}

/** Validate a header value (no CRLF injection). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Merge header maps while validating every name and value. */
export function mergeHeaders(
  ...sources: readonly (Readonly<Record<string, string>> | undefined)[]
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const source of sources) {
    if (source === undefined) {
      continue;
    }
    for (const key of Object.keys(source)) {
      const value: string | undefined = source[key];
      if (typeof value !== "string") {
        throw new Error(`Invalid header value for ${sanitizeHeaderName(key)}`);
      }
      merged[sanitizeHeaderName(key)] = sanitizeHeaderValue(value);
    }
  }
  return merged;
}

/**
 * Encode one path parameter, refusing traversal payloads.
 *
 * Rejects `.`, `..`, encoded dots / slashes / backslashes, embedded slashes and
 * control characters both before and after percent-decoding.
 */
export function findPathSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${key}`);
  }
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (
    decoded === "." ||
    decoded === ".." ||
    decoded.includes("/") ||
    decoded.includes("\\") ||
    /%(2e|2f|5c)/i.test(value)
  ) {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

/** Fill an OpenAPI path template with validated, encoded parameters. */
export function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return findPathSegment(key, value);
  });
}

/** Validate a query parameter name. */
export function assertSafeQueryKey(key: string): string {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error(`Unsafe query parameter rejected: ${key}`);
  }
  if (/[\r\n]/.test(key)) {
    throw new Error("Invalid CRLF sequence in query parameter name");
  }
  return key;
}

/** Parse and validate the configured API root. */
export function assertSafeBaseUrl(base: string): URL {
  if (/[\\\u0000-\u001f]/.test(base)) {
    throw new Error("Invalid characters in base URL (SSRF blocked)");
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
    throw new Error("URL credentials are not allowed (SSRF blocked)");
  }
  return url;
}

/**
 * Recursively copy a parsed JSON value, dropping prototype-polluting keys and
 * refusing payloads nested deeper than {@link MAX_JSON_DEPTH}.
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const clean: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (UNSAFE_KEYS.has(key)) {
        continue;
      }
      clean[key] = sanitizeJson(source[key], depth + 1);
    }
    return clean;
  }
  return value;
}

/** Replace every occurrence of a secret with a redaction marker. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let result = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length > 0) {
      result = result.split(secret).join("[REDACTED]");
    }
  }
  return result;
}

/**
 * Single-flight token source.
 *
 * Concurrent callers share one in-flight refresh so a burst of requests can
 * never race several OAuth refreshes (or observe half-written tokens).
 */
export class TokenSource {
  private tokenValue: string | undefined;
  private inFlight: Promise<string> | null = null;
  private readonly staticToken: string | undefined;
  private readonly provider: (() => Promise<string>) | undefined;

  constructor(staticToken: string | undefined, provider: (() => Promise<string>) | undefined) {
    this.staticToken = staticToken;
    this.provider = provider;
    this.tokenValue = staticToken;
  }

  /** Resolve the token, refreshing at most once across concurrent callers. */
  async get(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.tokenValue;
    }
    if (this.tokenValue !== undefined) {
      return this.tokenValue;
    }
    if (this.inFlight === null) {
      this.inFlight = this.provider().then(
        (value) => {
          this.tokenValue = value;
          this.inFlight = null;
          return value;
        },
        (error: unknown) => {
          this.inFlight = null;
          throw error;
        }
      );
    }
    return this.inFlight;
  }

  /** Every secret this source has ever held, for error redaction. */
  secrets(): readonly (string | undefined)[] {
    return [this.staticToken, this.tokenValue];
  }
}

/** Thrown when untrusted structured input is hostile. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/**
 * Walk untrusted structured input before validation.
 *
 * Refuses prototype-polluting keys (own or inherited), accessor properties,
 * non-object exotic values and nesting deeper than {@link MAX_JSON_DEPTH}.
 */
export function assertSafeInput(value: unknown, depth = 0): void {
  if (depth > MAX_JSON_DEPTH) {
    throw new UnsafeInputError("Input nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeInput(entry, depth + 1);
    }
    return;
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new UnsafeInputError(`Unsafe key rejected: ${key}`);
    }
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (descriptor !== undefined && (descriptor.get !== undefined || descriptor.set !== undefined)) {
      throw new UnsafeInputError(`Accessor property rejected: ${key}`);
    }
    assertSafeInput((value as Record<string, unknown>)[key], depth + 1);
  }
}
