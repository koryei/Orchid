/**
 * Hostile-input guards shared by the SDK client and the semantic MCP server:
 * SSRF origin pinning, path-segment traversal rejection, prototype-pollution
 * filtering, header-injection checks, payload bounds and secret redaction.
 */

/** Scalar value accepted as a query-string parameter. */
export type QueryScalar = string | number | boolean | null | undefined;

/** Supplier of a fresh OAuth bearer token. */
export type TokenProvider = () => Promise<string>;

/** Keys that would mutate an object prototype when merged into a payload. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Longest accepted path segment, query value or MCP string parameter. */
export const MAX_TEXT_LENGTH = 2048;

/** Deepest accepted JSON payload nesting. */
export const MAX_JSON_DEPTH = 16;

/** Largest accepted JSON payload node count. */
export const MAX_JSON_NODES = 5000;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const FORBIDDEN_SEGMENT_CHARS = /[%\\/\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

/** Remove known secrets and bearer credentials from a diagnostic string. */
export function redactSecrets(text: string, ...known: readonly (string | undefined)[]): string {
  let out = text;
  for (const secret of known) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out.replace(BEARER, "Bearer [redacted]");
}

/** Validate the API root: absolute HTTP(S), no credentials, no query or fragment. */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/** Reject request paths that could escape the pinned origin or smuggle headers. */
export function assertSafePath(path: string): string {
  if (path.length === 0) {
    throw new Error("Empty request path");
  }
  if (path.length > MAX_TEXT_LENGTH) {
    throw new Error("Request path too long");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control character in request path rejected");
  }
  if (path.includes("\\")) {
    throw new Error("Backslash in request path rejected");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative request path rejected");
  }
  return path;
}

/** Validate and percent-encode one OpenAPI path parameter. */
export function sanitizeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value.length > MAX_TEXT_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Control character in path parameter rejected");
  }
  if (FORBIDDEN_SEGMENT_CHARS.test(value) || value === "." || value.includes("..")) {
    throw new Error("Path traversal segment rejected");
  }
  return encodeURIComponent(value);
}

/** Copy a query map while dropping empty values and refusing polluted keys. */
export function sanitizeQuery(query: Readonly<Record<string, QueryScalar>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Prototype pollution key rejected: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Control character in query key rejected");
    }
    const text = String(value);
    if (text.length > MAX_TEXT_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    if (CONTROL_CHARS.test(text)) {
      throw new Error(`Control character in query parameter rejected: ${key}`);
    }
    out[key] = text;
  }
  return out;
}

/** Reject header names that are not RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject header values containing CRLF or other control characters. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/**
 * Walk a JSON payload iteratively, refusing prototype-polluting keys, excessive
 * nesting and oversized documents before anything is serialized or dispatched.
 */
export function assertSafePayload(value: unknown): unknown {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (item === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      throw new Error("Payload too large");
    }
    if (item.depth > MAX_JSON_DEPTH) {
      throw new Error("Payload nesting too deep");
    }
    const current = item.value;
    if (Array.isArray(current)) {
      for (const child of current) {
        stack.push({ value: child, depth: item.depth + 1 });
      }
      continue;
    }
    if (isRecord(current)) {
      for (const key of Object.keys(current)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Prototype pollution key rejected: ${key}`);
        }
        stack.push({ value: current[key], depth: item.depth + 1 });
      }
    }
  }
  return value;
}

/** Non-throwing form of {@link assertSafePayload}, usable inside Zod refinements. */
export function isSafePayload(value: unknown): boolean {
  try {
    assertSafePayload(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Single-flight bearer token cache: concurrent requests share one refresh so a
 * token rotation can never interleave and leak a half-refreshed credential.
 */
export class TokenSource {
  private cached: string | undefined;
  private pending: Promise<string> | undefined;
  private readonly provider: TokenProvider | undefined;
  private readonly staticToken: string | undefined;

  constructor(staticToken: string | undefined, provider: TokenProvider | undefined) {
    this.staticToken = staticToken;
    this.provider = provider;
    this.cached = staticToken;
  }

  /** Drop the cached credential so the next request refreshes exactly once. */
  invalidate(): void {
    this.cached = undefined;
    this.pending = undefined;
  }

  /** Current credential, refreshing at most once across concurrent callers. */
  async get(): Promise<string | undefined> {
    if (this.provider === undefined) {
      return this.staticToken;
    }
    if (this.cached !== undefined) {
      return this.cached;
    }
    if (this.pending === undefined) {
      this.pending = this.provider().then(
        (token) => {
          this.cached = token;
          this.pending = undefined;
          return token;
        },
        (error: unknown) => {
          this.pending = undefined;
          const message = error instanceof Error ? error.message : "unknown error";
          throw new Error(redactSecrets(`Token refresh failed: ${message}`));
        }
      );
    }
    return this.pending;
  }
}
