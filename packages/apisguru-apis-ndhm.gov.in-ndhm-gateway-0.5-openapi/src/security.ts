/**
 * Hardening helpers shared by the SDK client and the MCP server.
 *
 * Every helper is pure and zero-dependency: they neutralise hostile input
 * (SSRF, path traversal, prototype pollution, CRLF injection, unbounded
 * payloads and secret leakage) before it reaches `fetch` or an error message.
 */

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SCHEME_PREFIX = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Error raised when hostile or oversized input is refused. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Maximum nesting, node count and string length accepted for JSON payloads. */
export interface JsonLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxString: number;
}

/** Default bounds applied to every JSON payload and MCP tool input. */
export const DEFAULT_JSON_LIMITS: JsonLimits = { maxDepth: 8, maxNodes: 512, maxString: 8192 };

function decodeSegment(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Validate a header name and refuse prototype-polluting names. */
export function sanitizeHeaderName(name: string): string {
  if (name.length === 0 || name.length > 256 || !HEADER_NAME.test(name)) {
    throw new SecurityError(`Invalid header name: ${JSON.stringify(name.slice(0, 32))}`);
  }
  if (FORBIDDEN_KEYS.has(name.toLowerCase())) {
    throw new SecurityError(`Forbidden header name: ${name}`);
  }
  return name;
}

/** Refuse CRLF sequences and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid CRLF or control character in header value");
  }
  return value;
}

/** Refuse traversal, separators and encoded dot segments in a path parameter. */
export function sanitizePathParam(name: string, value: string): string {
  if (value.length === 0 || value.length > 256) {
    throw new SecurityError(`Invalid length for path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError(`Invalid control character in path parameter: ${name}`);
  }
  let current = value;
  for (let pass = 0; pass < 4; pass += 1) {
    if (/[\/\\]/.test(current) || current === "." || current === "..") {
      throw new SecurityError(`Path traversal blocked in path parameter: ${name}`);
    }
    const next = decodeSegment(current);
    if (next === current) {
      break;
    }
    current = next;
  }
  return value;
}

/**
 * Refuse absolute URLs, dot segments, backslashes and protocol-relative paths
 * before a request path is joined onto the configured base URL.
 */
export function assertSafeUrlPath(path: string): void {
  if (path.length === 0 || path.length > 2048) {
    throw new SecurityError("Invalid request path length");
  }
  if (CONTROL_CHARS.test(path)) {
    throw new SecurityError("Invalid control character in request path");
  }
  if (path.includes("\\")) {
    throw new SecurityError("Invalid backslash in request path");
  }
  if (SCHEME_PREFIX.test(path)) {
    throw new SecurityError("Absolute URL in request path blocked (SSRF)");
  }
  if (path.startsWith("//")) {
    throw new SecurityError("Protocol-relative request path blocked");
  }
  for (const segment of path.split("/")) {
    const decoded = decodeSegment(segment);
    if (segment === "." || segment === ".." || decoded === "." || decoded === "..") {
      throw new SecurityError("Path traversal blocked in request path");
    }
  }
}

/**
 * Join a request path onto a base URL while pinning the origin and the base
 * path prefix, so a hostile path or base can never redirect the request.
 */
export function resolveSameOrigin(base: string, path: string): URL {
  assertSafeUrlPath(path);
  const trimmed = base.endsWith("/") ? base.slice(0, -1) : base;
  const baseUrl = new URL(trimmed);
  if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
    throw new SecurityError(`Unsupported protocol: ${baseUrl.protocol}`);
  }
  if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
    throw new SecurityError("Credentials are not allowed in the base URL");
  }
  if (/\/\.\.?(\/|$)/.test(trimmed)) {
    throw new SecurityError("Dot segment in base URL blocked (SSRF)");
  }
  const basePath = baseUrl.pathname.replace(/\/+$/, "");
  const relative = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${baseUrl.origin}${basePath}${relative}`);
  if (url.origin !== baseUrl.origin) {
    throw new SecurityError("URL origin mismatch (SSRF blocked)");
  }
  if (!url.pathname.startsWith(`${basePath}/`)) {
    throw new SecurityError("URL escapes the configured base path (SSRF blocked)");
  }
  return url;
}

/** Iteratively check a JSON-like value against depth, node and string bounds. */
export function jsonWithinLimits(value: unknown, limits: JsonLimits = DEFAULT_JSON_LIMITS): boolean {
  try {
    const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
    let nodes = 0;
    while (stack.length > 0) {
      const entry = stack.pop();
      if (entry === undefined) {
        break;
      }
      nodes += 1;
      if (nodes > limits.maxNodes || entry.depth > limits.maxDepth) {
        return false;
      }
      const current = entry.value;
      if (typeof current === "string") {
        if (current.length > limits.maxString) {
          return false;
        }
        continue;
      }
      if (current === null || typeof current !== "object") {
        continue;
      }
      const depth = entry.depth + 1;
      if (Array.isArray(current)) {
        for (const item of current) {
          stack.push({ value: item, depth });
        }
        continue;
      }
      for (const [key, item] of Object.entries(current as Record<string, unknown>)) {
        if (key.length > 256) {
          return false;
        }
        stack.push({ value: item, depth });
      }
    }
    return true;
  } catch {
    return false;
  }
}

function cloneWithoutForbidden(value: unknown, depth: number, limits: JsonLimits): unknown {
  if (depth > limits.maxDepth) {
    throw new SecurityError("Payload nesting too deep");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => cloneWithoutForbidden(item, depth + 1, limits));
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = cloneWithoutForbidden(item, depth + 1, limits);
  }
  return out;
}

/** Bound and strip prototype-polluting keys from a JSON payload. */
export function sanitizeJson(value: unknown, limits: JsonLimits = DEFAULT_JSON_LIMITS): unknown {
  if (!jsonWithinLimits(value, limits)) {
    throw new SecurityError("Payload exceeds size or nesting limits");
  }
  return cloneWithoutForbidden(value, 0, limits);
}

const SECRET_PATTERNS: ReadonlyArray<readonly [RegExp, string]> = [
  [/Bearer\s+[A-Za-z0-9\-._~+\/]+=*/gi, "Bearer [REDACTED]"],
  [/((?:access|refresh)_?token|client_?secret|authorization|password)\s*[=:]\s*"?[^"\s,&}]+/gi, "$1=[REDACTED]"],
  [/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g, "[REDACTED]"],
];

/** Strip bearer tokens, JWTs and credential pairs from a message. */
export function redactSecrets(message: string): string {
  let out = message;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Collapse concurrent calls that share a key into one in-flight promise. */
export class SingleFlight<K, V> {
  private readonly inflight = new Map<K, Promise<V>>();

  run(key: K, task: () => Promise<V>): Promise<V> {
    const existing = this.inflight.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const promise = task();
    this.inflight.set(key, promise);
    const release = (): void => {
      this.inflight.delete(key);
    };
    promise.then(release, release);
    return promise;
  }

  get size(): number {
    return this.inflight.size;
  }
}
