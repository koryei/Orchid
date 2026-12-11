/**
 * Hardening primitives shared by the SDK client and the MCP server:
 * input sanitising, resource bounds, secret redaction and single-flight tokens.
 */

/** Maximum nesting depth accepted for a JSON request body. */
export const MAX_JSON_DEPTH = 24;

/** Maximum number of nodes accepted for a JSON request body. */
export const MAX_JSON_NODES = 4096;

/** Maximum length of a single string inside a JSON request body. */
export const MAX_STRING_LENGTH = 262_144;

/** Maximum number of bytes buffered from an HTTP response. */
export const MAX_RESPONSE_BYTES = 8_388_608;

/** Maximum length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 1024;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SAFE_PATH_SEGMENT = /^[A-Za-z0-9~._:-]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const CRLF = /[\r\n]/;
const TRAVERSAL = /\.\.|%2e|%5c|\\/i;

/** True when `key` is a prototype-polluting object key. */
export function isUnsafeKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Reject prototype-polluting keys (`__proto__`, `constructor`, `prototype`). */
export function assertSafeKey(key: string): void {
  if (isUnsafeKey(key)) throw new Error(`Unsafe object key: ${key}`);
}

/** Reject a header name that could smuggle a second header. */
export function sanitizeHeaderName(name: string): string {
  if (name.length === 0) throw new Error("Empty header name");
  if (!HEADER_NAME.test(name)) throw new Error(`Invalid header name: ${name}`);
  return name;
}

/** Reject CRLF / control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) throw new Error("Invalid CRLF sequence in header value");
  if (CONTROL_CHARS.test(value)) throw new Error("Invalid control character in header value");
  return value;
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Anything that could escape the segment (slashes, backslashes, pre-encoded
 * percent escapes, dot segments, control characters) is refused outright, so a
 * traversal payload can never reach the URL.
 */
export function sanitizePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) throw new Error("Empty path parameter");
  if (raw.length > MAX_PATH_PARAM_LENGTH) throw new Error("Path parameter too long");
  if (!SAFE_PATH_SEGMENT.test(raw) || raw.includes("..")) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Validate and normalise a query string value. */
export function sanitizeQueryValue(value: string): string {
  if (value.length > MAX_STRING_LENGTH) throw new Error("Query parameter too long");
  if (CONTROL_CHARS.test(value)) throw new Error("Invalid control character in query parameter");
  return value;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Parse the API root and refuse origin-override tricks: embedded credentials,
 * whitespace or `@`/`\` in the authority, and dot segments in the base path.
 */
export function parseBaseUrl(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.hostname.length === 0) throw new Error("Base URL must include a host");
  if (/[\\@\s]/.test(url.host)) throw new Error("Unsafe base URL host (SSRF blocked)");
  const rawPath = raw.split(/[?#]/)[0] ?? raw;
  const decodedPath = safeDecode(url.pathname);
  if (TRAVERSAL.test(rawPath) || decodedPath.includes("..") || decodedPath.includes("\\")) {
    throw new Error("Unsafe base URL path (SSRF blocked)");
  }
  return url;
}

function jsonProblem(value: unknown): string | null {
  const stack: (readonly [unknown, number])[] = [[value, 0]];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) break;
    const [current, depth] = entry;
    nodes += 1;
    if (nodes > MAX_JSON_NODES) return "JSON payload exceeds the maximum node count";
    if (depth > MAX_JSON_DEPTH) return "JSON payload exceeds the maximum nesting depth";
    if (typeof current === "string") {
      if (current.length > MAX_STRING_LENGTH) return "JSON payload contains an oversized string";
      continue;
    }
    if (current === null || typeof current !== "object") continue;
    if (Array.isArray(current)) {
      for (const item of current) stack.push([item, depth + 1]);
      continue;
    }
    for (const [key, item] of Object.entries(current)) {
      if (isUnsafeKey(key)) return `Unsafe object key: ${key}`;
      stack.push([item, depth + 1]);
    }
  }
  return null;
}

/** True when `value` is JSON of bounded depth, node count, string size and safe keys. */
export function isBoundedJson(value: unknown): boolean {
  return jsonProblem(value) === null;
}

/** Throw a descriptive error when `value` is unbounded JSON or carries unsafe keys. */
export function assertBoundedJson(value: unknown): void {
  const problem = jsonProblem(value);
  if (problem !== null) throw new Error(problem);
}

function cloneJson(value: unknown, depth: number): unknown {
  if (value === null || typeof value !== "object") return value;
  if (depth > MAX_JSON_DEPTH) throw new Error("JSON payload exceeds the maximum nesting depth");
  if (Array.isArray(value)) return value.map((item) => cloneJson(item, depth + 1));
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, item] of Object.entries(value)) {
    assertSafeKey(key);
    out[key] = cloneJson(item, depth + 1);
  }
  return out;
}

/** Validate a request body and return a null-prototype deep copy of it. */
export function sanitizeJsonBody(value: unknown): unknown {
  assertBoundedJson(value);
  return cloneJson(value, 0);
}

/** Enforce the response buffering limit before parsing. */
export function assertResponseSize(text: string): void {
  if (text.length > MAX_RESPONSE_BYTES) throw new Error("Response body exceeds the size limit");
}

/** Remove bearer tokens, Google access tokens and API keys from a message. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(Bearer)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]")
    .replace(/\bya29\.[A-Za-z0-9._-]+/g, "[REDACTED]")
    .replace(/([?&](?:key|oauth_token|access_token|id_token|refresh_token)=)[^&\s"']+/gi, "$1[REDACTED]");
}

/**
 * Single-flight bearer token source.
 *
 * Concurrent callers share one refresh promise, so a burst of requests can
 * never start a refresh race; a failed refresh clears the slot for the next
 * attempt and {@link TokenSource.invalidate} discards both the cached token and
 * any refresh that was already in flight.
 */
export class TokenSource {
  private readonly loader: () => Promise<string>;
  private inflight: Promise<string> | null = null;
  private cached: string | null = null;
  private generation = 0;

  constructor(loader: () => Promise<string>) {
    this.loader = loader;
  }

  /** Return a valid token, refreshing at most once for concurrent callers. */
  get(): Promise<string> {
    if (this.cached !== null) return Promise.resolve(this.cached);
    if (this.inflight === null) {
      const generation = this.generation;
      this.inflight = this.loader().then(
        (token: string) => {
          const clean = sanitizeHeaderValue(token);
          if (generation === this.generation) {
            this.cached = clean;
            this.inflight = null;
          }
          return clean;
        },
        (error: unknown) => {
          if (generation === this.generation) this.inflight = null;
          throw error;
        }
      );
    }
    return this.inflight;
  }

  /** Drop the cached token and any refresh that is still in flight. */
  invalidate(): void {
    this.cached = null;
    this.inflight = null;
    this.generation += 1;
  }
}
