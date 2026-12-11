/**
 * Defensive primitives shared by the zero-dependency SDK client and the
 * semantic MCP server.
 *
 * Every helper is deterministic, dependency free and throws a typed
 * `Error` describing the rejected class of input:
 *
 * - origin pinning and credential rejection (SSRF),
 * - dot-segment, separator and control-character rejection in path
 *   parameters (path traversal),
 * - dangerous-key stripping for JSON payloads (prototype pollution),
 * - CRLF and header-name validation (header injection),
 * - payload depth/size bounds and single-flight token refresh (DoS and
 *   credential races).
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_JSON_DEPTH = 32;
const MAX_INPUT_DEPTH = 12;
const MAX_INPUT_NODES = 2048;
const REDACTED = "[REDACTED]";

/** Async or sync supplier of a short-lived bearer token. */
export type TokenProvider = () => Promise<string> | string;

/** Reject CR/LF, NUL and other control characters inside a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names outside the RFC 7230 token character set. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** True for keys that mutate object prototypes when assigned. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Validate and percent-encode one OpenAPI path parameter.
 *
 * The raw value, its percent-decoded form and its dot segments are all
 * inspected so `..`, `%2e%2e`, `..%2f`, `%2e%2e%2f` and backslash variants
 * can never escape the template segment they were bound to.
 */
export function encodePathValue(name: string, value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid path parameter (control characters blocked): ${name}`);
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    throw new Error(`Invalid path parameter (malformed encoding): ${name}`);
  }
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Invalid path parameter (control characters blocked): ${name}`);
  }
  const segments = decoded.split(/[/\\]/);
  if (segments.some((segment) => segment === "." || segment === "..")) {
    throw new Error(`Invalid path parameter (traversal blocked): ${name}`);
  }
  if (segments.length > 1) {
    throw new Error(`Invalid path parameter (separator blocked): ${name}`);
  }
  return encodeURIComponent(value);
}

function sanitizeValue(value: unknown, depth: number): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeValue(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(source)) {
      if (isForbiddenKey(key)) {
        continue;
      }
      out[key] = sanitizeValue(source[key], depth + 1);
    }
    return out;
  }
  return value;
}

/** Deep-copy a JSON payload while dropping prototype-polluting keys. */
export function sanitizeJson<T>(value: T): T {
  return sanitizeValue(value, 0) as T;
}

/** Only `http:` and `https:` endpoints are addressable. */
export function assertHttpProtocol(url: URL): void {
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
}

/** Reject `user:pass@host` authorities that redirect requests elsewhere. */
export function assertNoCredentials(url: URL): void {
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL credentials are not allowed (SSRF blocked)");
  }
}

/** Pin the resolved request URL to the configured origin and API root. */
export function assertPinnedOrigin(url: URL, base: URL): void {
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  if (prefix.length === 0) {
    return;
  }
  if (url.pathname !== prefix && !url.pathname.startsWith(`${prefix}/`)) {
    throw new Error("URL path escaped the API root (SSRF blocked)");
  }
}

/** Reject relative paths that could be re-interpreted as a new authority or scheme. */
export function assertRelativePath(relative: string): void {
  const stripped = relative.replace(/^\/+/, "");
  if (
    relative.startsWith("//") ||
    relative.includes("\\") ||
    relative.includes("://") ||
    /^[a-z][a-z0-9+.-]*:/i.test(stripped)
  ) {
    throw new Error("Invalid endpoint path (SSRF blocked)");
  }
}

/**
 * Bound an arbitrary JSON value by depth and node count before it reaches a
 * recursive Zod schema. Protects against stack exhaustion and oversized
 * payloads from untrusted MCP callers.
 */
export function assertBoundedInput(input: unknown): void {
  let nodes = 0;
  const walk = (value: unknown, depth: number): void => {
    if (depth > MAX_INPUT_DEPTH) {
      throw new Error("Input nesting too deep");
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      throw new Error("Input too large");
    }
    if (Array.isArray(value)) {
      for (const entry of value) {
        walk(entry, depth + 1);
      }
      return;
    }
    if (value !== null && typeof value === "object") {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        walk(record[key], depth + 1);
      }
    }
  };
  walk(input, 0);
}

/** Remove a known secret from a diagnostic message. */
export function redactSecret(message: string, secret: string | undefined): string {
  if (secret === undefined || secret.length === 0) {
    return message;
  }
  return message.split(secret).join(REDACTED);
}

/**
 * Single-flight bearer token source.
 *
 * Concurrent callers that arrive while a refresh is in flight share the very
 * same promise, so a burst of parallel requests can never perform more than
 * one refresh (the classic OAuth refresh race). A provider that throws
 * synchronously is normalised into a rejected promise, and the in-flight slot
 * is always released, so one failed refresh can never poison later requests.
 */
export class TokenResolver {
  private readonly staticToken: string | undefined;
  private readonly provider: TokenProvider | undefined;
  private pending: Promise<string> | null = null;

  constructor(staticToken: string | undefined, provider: TokenProvider | undefined) {
    this.staticToken = staticToken;
    this.provider = provider;
  }

  resolve(): Promise<string | undefined> {
    const provider = this.provider;
    if (provider === undefined) {
      return Promise.resolve(this.staticToken);
    }
    if (this.pending === null) {
      let created: Promise<string>;
      try {
        created = Promise.resolve(provider());
      } catch (error) {
        created = Promise.reject(error instanceof Error ? error : new Error(String(error)));
      }
      this.pending = created.finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }
}
