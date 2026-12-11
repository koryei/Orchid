/**
 * Hardening primitives shared by the SDK client and the MCP server.
 *
 * Every helper either returns a validated value or throws an
 * {@link UnsafeInputError}. Together they block origin override (SSRF), path
 * traversal, prototype pollution, CRLF/header injection, payload bombs and
 * secret leakage, so the individual endpoint methods stay thin.
 */

/** Error thrown when input would be unsafe to place on the wire. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Deepest JSON nesting accepted in a request body or MCP tool input. */
export const MAX_JSON_DEPTH = 24;
/** Largest JSON node count accepted in a request body or MCP tool input. */
export const MAX_JSON_NODES = 4096;

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ENCODED_TRAVERSAL = /%(?:2e|2f|5c)/i;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const QUERY_NAME = /^[A-Za-z0-9_.\-[\]]+$/;
const SENSITIVE_NAME = /token|secret|password|signature|credential|authorization|cookie|key/i;

/** True when `key` would rewrite an object prototype if assigned. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

function assertNoControlChars(value: string, label: string): void {
  if (CONTROL_CHARS.test(value)) {
    throw new UnsafeInputError(`${label} contains control characters`);
  }
}

/** Rejects empty, traversal, encoded-slash and control-character path values. */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new UnsafeInputError(`Empty path parameter: ${name}`);
  }
  assertNoControlChars(value, `Path parameter ${name}`);
  if (value.includes("..") || value.includes("\\") || ENCODED_TRAVERSAL.test(value)) {
    throw new UnsafeInputError(`Path traversal rejected in path parameter: ${name}`);
  }
  return value;
}

/** Rejects prototype-polluting or malformed query parameter names. */
export function assertSafeQueryKey(key: string): string {
  if (isForbiddenKey(key)) {
    throw new UnsafeInputError(`Prototype pollution rejected in query parameter: ${key}`);
  }
  if (!QUERY_NAME.test(key)) {
    throw new UnsafeInputError(`Invalid query parameter name: ${key}`);
  }
  return key;
}

/** Rejects CRLF and control characters in a query parameter value. */
export function assertSafeQueryValue(key: string, value: string): string {
  assertNoControlChars(value, `Query parameter ${key}`);
  return value;
}

/** Rejects malformed header names and CRLF/header injection in values. */
export function assertSafeHeader(name: string, value: string): void {
  if (isForbiddenKey(name)) {
    throw new UnsafeInputError(`Prototype pollution rejected in header name: ${name}`);
  }
  if (!HEADER_NAME.test(name)) {
    throw new UnsafeInputError(`Invalid header name: ${name}`);
  }
  assertNoControlChars(value, `Header ${name}`);
}

/** Rejects relative, non-HTTP and credential-carrying service origins. */
export function assertSafeBaseUrl(raw: string): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new UnsafeInputError("Base URL must be an absolute URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new UnsafeInputError(`Unsupported base URL protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new UnsafeInputError("Base URL must not contain credentials");
  }
  if (parsed.hostname.length === 0) {
    throw new UnsafeInputError("Base URL must contain a host");
  }
  return raw.replace(/\/+$/, "");
}

/** Rejects any resolved request URL that leaves the configured origin. */
export function assertSameOrigin(base: string, candidate: string): string {
  const expected = new URL(base).origin;
  let target: URL;
  try {
    target = new URL(candidate);
  } catch {
    throw new UnsafeInputError("Request URL must be absolute");
  }
  if (target.origin !== expected) {
    throw new UnsafeInputError("Origin override rejected: request URL leaves the configured origin");
  }
  return candidate;
}

/** Options bounding how much JSON is accepted. */
export interface JsonSafetyOptions {
  maxDepth?: number;
  maxNodes?: number;
}

/**
 * Returns a human readable problem for unsafe JSON, or `null` when the value is
 * bounded, plain and free of prototype-polluting keys.
 */
export function jsonSafetyProblem(value: unknown, options: JsonSafetyOptions = {}): string | null {
  const maxDepth = options.maxDepth ?? MAX_JSON_DEPTH;
  const maxNodes = options.maxNodes ?? MAX_JSON_NODES;
  let nodes = 0;

  const walk = (node: unknown, depth: number): string | null => {
    nodes += 1;
    if (nodes > maxNodes) {
      return `JSON payload exceeds ${maxNodes} nodes`;
    }
    if (depth > maxDepth) {
      return `JSON payload exceeds depth ${maxDepth}`;
    }
    if (
      node === null ||
      typeof node === "string" ||
      typeof node === "number" ||
      typeof node === "boolean"
    ) {
      return null;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    if (typeof node !== "object") {
      return `Unsupported JSON value type: ${typeof node}`;
    }
    const proto = Object.getPrototypeOf(node);
    if (proto !== Object.prototype && proto !== null) {
      return "Prototype pollution rejected: JSON value is not a plain object";
    }
    for (const [key, item] of Object.entries(node as Record<string, unknown>)) {
      if (isForbiddenKey(key)) {
        return `Prototype pollution rejected in JSON key: ${key}`;
      }
      if (CONTROL_CHARS.test(key)) {
        return "JSON key contains control characters";
      }
      const problem = walk(item, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };

  return walk(value, 0);
}

/** Throws {@link UnsafeInputError} unless the JSON payload is safe to send. */
export function assertSafeJson(
  value: unknown,
  label = "JSON payload",
  options: JsonSafetyOptions = {}
): unknown {
  const problem = jsonSafetyProblem(value, options);
  if (problem !== null) {
    throw new UnsafeInputError(`${label}: ${problem}`);
  }
  return value;
}

/** Replaces the values of sensitive query parameters with a placeholder. */
export function redactUrl(raw: string): string {
  const queryAt = raw.indexOf("?");
  if (queryAt < 0) {
    return raw;
  }
  const head = raw.slice(0, queryAt);
  const rest = raw.slice(queryAt + 1);
  const hashAt = rest.indexOf("#");
  const query = hashAt < 0 ? rest : rest.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : rest.slice(hashAt);
  const out = new URLSearchParams();
  for (const [key, value] of new URLSearchParams(query)) {
    out.append(key, SENSITIVE_NAME.test(key) && value.length > 0 ? "***" : value);
  }
  const text = out.toString();
  return text.length === 0 ? `${head}${tail}` : `${head}?${text}${tail}`;
}

/**
 * Collects secret values (credential headers) so they can be scrubbed from any
 * error message before it escapes the client.
 */
export function collectSecrets(
  sources: ReadonlyArray<Record<string, string> | undefined>
): string[] {
  const secrets: string[] = [];
  for (const source of sources) {
    if (source === undefined) {
      continue;
    }
    for (const [key, value] of Object.entries(source)) {
      if (!SENSITIVE_NAME.test(key)) {
        continue;
      }
      for (const part of [value, value.slice(value.indexOf(" ") + 1)]) {
        if (part.length >= 4 && !secrets.includes(part)) {
          secrets.push(part);
        }
      }
    }
  }
  return secrets.sort((a, b) => b.length - a.length);
}

/** Removes every known secret from `text`. */
export function redactSecrets(text: string, secrets: readonly string[]): string {
  let out = text;
  for (const secret of secrets) {
    out = out.split(secret).join("***");
  }
  return out;
}

/** Builds a message for an arbitrary transport error without leaking secrets. */
export function safeErrorMessage(error: unknown, secrets: readonly string[]): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Unknown transport error";
  return redactSecrets(raw.length === 0 ? "Transport error" : raw, secrets);
}

/** Wraps a transport error so its message never carries a credential. */
export function sanitizeTransportError(error: unknown, secrets: readonly string[]): Error {
  const wrapped = new Error(safeErrorMessage(error, secrets));
  wrapped.name = error instanceof Error ? error.name : "Error";
  return wrapped;
}

/** Fetches a bearer token; may be called concurrently. */
export type TokenFetcher = () => Promise<string>;

/**
 * Single-flight bearer token cache.
 *
 * Concurrent callers share one in-flight refresh, which removes the refresh
 * race where N parallel requests each mint a new token and invalidate the
 * others. Failed refreshes are reported without echoing the token.
 */
export class AuthTokenProvider {
  private readonly fetcher: TokenFetcher;
  private token: string | null = null;
  private inflight: Promise<string> | null = null;
  private refreshes = 0;

  constructor(fetcher: TokenFetcher) {
    this.fetcher = fetcher;
  }

  /** Number of refreshes actually executed; concurrent callers share one. */
  get refreshCount(): number {
    return this.refreshes;
  }

  /** Returns a token, refreshing at most once for concurrent callers. */
  get(): Promise<string> {
    if (this.token !== null) {
      return Promise.resolve(this.token);
    }
    if (this.inflight === null) {
      this.refreshes += 1;
      this.inflight = this.fetcher().then(
        (token) => {
          if (token.length === 0) {
            this.inflight = null;
            throw new UnsafeInputError("Token provider returned an empty token");
          }
          this.token = token;
          this.inflight = null;
          return token;
        },
        (error: unknown) => {
          this.inflight = null;
          const name = error instanceof Error ? error.name : "Error";
          throw new Error(`Token refresh failed (${name})`);
        }
      );
    }
    return this.inflight;
  }

  /** Drops the cached token so the next call refreshes it. */
  invalidate(): void {
    this.token = null;
  }
}
