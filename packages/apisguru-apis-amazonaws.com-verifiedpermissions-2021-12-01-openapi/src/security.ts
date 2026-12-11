/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper here is deliberately small and dependency free so the SDK
 * bundle stays tiny while still refusing SSRF, traversal, prototype
 * pollution, header injection and token-leaking error messages.
 */

/** Keys that must never be copied into a freshly built object. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum object nesting accepted for JSON bodies and error payloads. */
export const MAX_JSON_DEPTH = 64;

/** Maximum length of a single header value. */
export const MAX_HEADER_VALUE = 8192;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that enable CRLF / NUL header splitting. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Returns true when `key` could be used to pollute a prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Deep-copies `value`, dropping `__proto__`, `constructor` and `prototype`
 * keys so hostile JSON can never mutate a prototype. Nesting is bounded.
 */
export function sanitizeJson<T>(value: T, depth = 0): T {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload exceeds the maximum nesting depth");
  }
  if (Array.isArray(value)) {
    const items = value.map((item: unknown) => sanitizeJson(item, depth + 1));
    return items as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(source)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      out[key] = sanitizeJson(item, depth + 1);
    }
    return out as unknown as T;
  }
  return value;
}

/** Throws when a header name or value could split the request head. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${JSON.stringify(name.slice(0, 32))}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid header value for ${name}: CRLF and NUL are not allowed`);
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error(`Invalid header value for ${name}: exceeds ${MAX_HEADER_VALUE} characters`);
  }
}

/** Validates every header and returns a pollution-free copy. */
export function sanitizeHeaders(
  headers: Record<string, string> | undefined
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    if (FORBIDDEN_KEYS.has(name)) continue;
    assertSafeHeader(name, value);
    out[name] = value;
  }
  return out;
}

/**
 * Refuses request paths that escape the configured origin or contain path
 * traversal, including percent-encoded variants (`%2e%2e`, `%2f`, `%5c`).
 */
export function assertSafePath(path: string): void {
  if (!path.startsWith("/")) {
    throw new Error("Request path must be absolute");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Request path contains control characters");
  }
  if (path.startsWith("//") || path.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  let decoded = path;
  for (let i = 0; i < 3; i += 1) {
    decoded = safeDecode(decoded);
    if (decoded.startsWith("//") || decoded.includes("\\")) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    if (/(^|\/)\.\.(\/|$)/.test(decoded) || /(^|\/)\.(\/|$)/.test(decoded)) {
      throw new Error("Refusing to send a request with path traversal segments");
    }
    if (decoded.includes("\u0000")) {
      throw new Error("Request path contains control characters");
    }
  }
}

/** Validates a service origin, rejecting credentials and non-HTTP schemes. */
export function assertSafeBaseUrl(raw: string): string {
  const trimmed = raw.replace(/\/+$/, "");
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http(s) base URLs are supported");
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (/[\r\n\u0000]/.test(trimmed)) {
    throw new Error("Base URL contains control characters");
  }
  return trimmed;
}

/** Validates an AWS region name before it is embedded in a host name. */
export function assertSafeRegion(region: string): string {
  if (!/^[a-z0-9-]+$/.test(region)) {
    throw new Error("Invalid region name");
  }
  return region;
}

const SECRET_KEY = /(token|secret|password|passwd|authorization|credential|api[-_]?key|session)/i;
const REDACTED = "[REDACTED]";

/** Masks bearer credentials and `key=value` secrets inside arbitrary text. */
export function redactText(text: string): string {
  return text
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${REDACTED}`)
    .replace(
      /((?:token|secret|password|passwd|authorization|credential|api[-_]?key)["'\s:=]+)[A-Za-z0-9._~+/=-]{4,}/gi,
      `$1${REDACTED}`
    );
}

/** Deep-copies `value`, masking every secret-looking key and string. */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    return REDACTED;
  }
  if (typeof value === "string") {
    return redactText(value);
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => redactSecrets(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) continue;
      out[key] = SECRET_KEY.test(key) ? REDACTED : redactSecrets(item, depth + 1);
    }
    return out;
  }
  return value;
}

/** Wraps an arbitrary thrown value so no credential survives in its message. */
export function toSafeError(error: unknown): Error {
  if (error instanceof Error) {
    const safe = new Error(redactText(error.message));
    safe.name = error.name;
    return safe;
  }
  return new Error(redactText(String(error)));
}

/** Fetches a fresh access token; must reject with an Error on failure. */
export type TokenFetcher = () => Promise<string>;

/**
 * Single-flight credential refresher.
 *
 * Concurrent callers share exactly one in-flight refresh, so a burst of
 * requests can never race multiple token exchanges (and never leak a token
 * through a rejected promise message). {@link invalidate} starts a new epoch:
 * waiters already attached to the old flight still settle with its result,
 * but no caller arriving after invalidation can join it, and a late
 * resolution of the old flight can never repopulate the cache.
 */
export class TokenRefresher {
  private readonly fetcher: TokenFetcher;
  private token: string | null = null;
  private inFlight: Promise<string> | null = null;
  private epoch = 0;
  private refreshes = 0;

  constructor(fetcher: TokenFetcher) {
    this.fetcher = fetcher;
  }

  /** Number of token exchanges actually started. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Current cached token, if any. */
  get current(): string | null {
    return this.token;
  }

  /** Drops the cached token and detaches any in-flight exchange. */
  invalidate(): void {
    this.token = null;
    this.inFlight = null;
    this.epoch += 1;
  }

  /** Returns a cached token or joins the single in-flight refresh. */
  getToken(): Promise<string> {
    if (this.token !== null) {
      return Promise.resolve(this.token);
    }
    if (this.inFlight !== null) {
      return this.inFlight;
    }
    const epoch = this.epoch;
    this.refreshes += 1;
    const pending: Promise<string> = this.fetcher().then(
      (token: string) => {
        if (epoch === this.epoch) {
          this.token = token;
          this.inFlight = null;
        }
        return token;
      },
      (error: unknown) => {
        if (epoch === this.epoch) {
          this.inFlight = null;
        }
        throw toSafeError(error);
      }
    );
    this.inFlight = pending;
    return pending;
  }
}
