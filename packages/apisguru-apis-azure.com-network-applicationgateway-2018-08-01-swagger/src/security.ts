/**
 * Defensive primitives shared by the SDK client and the MCP server.
 *
 * Covers SSRF/origin pinning, path traversal rejection, CRLF/header
 * injection, prototype pollution, bounded input guards (oversized and
 * deeply nested payloads) and secret redaction for error surfaces.
 */

/** Limits applied to untrusted structured input. */
export interface PayloadLimits {
  readonly maxDepth: number;
  readonly maxEntries: number;
  readonly maxString: number;
}

/** Default limits for request bodies and tool arguments. */
export const DEFAULT_LIMITS: PayloadLimits = {
  maxDepth: 12,
  maxEntries: 8192,
  maxString: 65_536,
};

/** Maximum serialized request body size in bytes. */
export const MAX_BODY_BYTES = 1_048_576;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Decode percent-encoding up to three times so double encoding cannot hide a payload. */
function decodeRepeated(value: string): string {
  let current = value;
  for (let round = 0; round < 3; round += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

interface WalkOptions {
  readonly label: string;
  readonly limits: PayloadLimits;
  readonly rejectForbiddenKeys: boolean;
}

/**
 * Walk structured input while enforcing depth, width and string limits.
 *
 * When `rejectForbiddenKeys` is set the walk throws on `__proto__`,
 * `constructor` or `prototype`; otherwise those keys are skipped.
 */
function walkPayload(value: unknown, options: WalkOptions): void {
  const { label, limits } = options;
  let entries = 0;
  const walk = (node: unknown, depth: number): void => {
    if (depth > limits.maxDepth) {
      throw new Error(`${label} nesting exceeds ${limits.maxDepth} levels`);
    }
    if (typeof node === "string") {
      if (node.length > limits.maxString) {
        throw new Error(`${label} string exceeds ${limits.maxString} characters`);
      }
      return;
    }
    if (node === null || node === undefined || typeof node === "number" || typeof node === "boolean") {
      return;
    }
    if (Array.isArray(node)) {
      entries += node.length;
      if (entries > limits.maxEntries) {
        throw new Error(`${label} exceeds ${limits.maxEntries} entries`);
      }
      for (const item of node) {
        walk(item, depth + 1);
      }
      return;
    }
    if (isRecord(node)) {
      for (const key of Object.keys(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          if (options.rejectForbiddenKeys) {
            throw new Error(`${label} contains forbidden key "${key}"`);
          }
          continue;
        }
        entries += 1;
        if (entries > limits.maxEntries) {
          throw new Error(`${label} exceeds ${limits.maxEntries} entries`);
        }
        walk(node[key], depth + 1);
      }
      return;
    }
    throw new Error(`${label} contains an unsupported value type`);
  };
  walk(value, 0);
}

/**
 * Reject oversized, over-nested or prototype-polluting structured input.
 *
 * @throws Error when a limit is exceeded or a dangerous key is present.
 */
export function assertSafePayload(
  value: unknown,
  label = "payload",
  limits: PayloadLimits = DEFAULT_LIMITS
): void {
  walkPayload(value, { label, limits, rejectForbiddenKeys: true });
}

/**
 * Deep copy of structured input with dangerous keys dropped.
 *
 * The copy is built from scratch, so no attacker-controlled key can reach
 * `Object.prototype` of the returned value, at any nesting depth.
 */
export function sanitizePayload(value: unknown, limits: PayloadLimits = DEFAULT_LIMITS): unknown {
  let entries = 0;
  const clone = (node: unknown, depth: number): unknown => {
    if (depth > limits.maxDepth) {
      throw new Error(`payload nesting exceeds ${limits.maxDepth} levels`);
    }
    if (typeof node === "string") {
      if (node.length > limits.maxString) {
        throw new Error(`payload string exceeds ${limits.maxString} characters`);
      }
      return node;
    }
    if (node === null || node === undefined || typeof node === "number" || typeof node === "boolean") {
      return node;
    }
    if (Array.isArray(node)) {
      entries += node.length;
      if (entries > limits.maxEntries) {
        throw new Error(`payload exceeds ${limits.maxEntries} entries`);
      }
      return node.map((item) => clone(item, depth + 1));
    }
    if (isRecord(node)) {
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          continue;
        }
        entries += 1;
        if (entries > limits.maxEntries) {
          throw new Error(`payload exceeds ${limits.maxEntries} entries`);
        }
        out[key] = clone(node[key], depth + 1);
      }
      return out;
    }
    throw new Error("payload contains an unsupported value type");
  };
  return clone(value, 0);
}

/**
 * Serialize a request body after sanitising it and enforcing a byte ceiling.
 *
 * @returns the JSON text, or `undefined` when there is no body.
 */
export function serializeBody(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  const text = JSON.stringify(sanitizePayload(body));
  if (text === undefined) {
    throw new Error("Request body is not serializable");
  }
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    throw new Error(`Request body exceeds ${MAX_BODY_BYTES} bytes`);
  }
  return text;
}

/**
 * Validate one path parameter before it is percent-encoded into a URL path.
 *
 * @returns the original (still encoded later) value.
 * @throws Error on empty, oversized, control-character, absolute-URL or
 *   traversal payloads, including `%2e%2e` style double encodings.
 */
export function assertSafePathParam(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  if (value.length > 512) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  const decoded = decodeRepeated(value);
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Control character in path parameter: ${name}`);
  }
  if (decoded.includes("://") || decoded.startsWith("//")) {
    throw new Error(`Absolute URL in path parameter: ${name}`);
  }
  for (const segment of decoded.split(/[\\/]+/)) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Path traversal in path parameter: ${name}`);
    }
  }
  if (decoded.includes("..")) {
    throw new Error(`Path traversal in path parameter: ${name}`);
  }
  return value;
}

/** Validate a fully expanded request path against traversal and control characters. */
export function assertSafeRequestPath(path: string): string {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control character in request path");
  }
  if (path.includes("\\")) {
    throw new Error("Backslash in request path");
  }
  const decoded = decodeRepeated(path);
  for (const segment of decoded.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Path traversal in request path");
    }
  }
  return path;
}

/** Validate query parameter names and reject prototype-polluting keys. */
export function assertSafeQuery(query: Record<string, unknown>): void {
  for (const key of Object.keys(query)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden query parameter: ${key}`);
    }
    if (CONTROL_CHARS.test(key)) {
      throw new Error("Control character in query parameter name");
    }
  }
}

/**
 * Validate a header name/value pair, rejecting CRLF and NUL injection.
 *
 * @returns the value unchanged when it is safe.
 */
export function sanitizeHeader(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${redactSecrets(name).slice(0, 64)}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value for ${name}`);
  }
  return value;
}

/**
 * Parse and pin a base URL: only http(s), never credentials, never a fragment.
 *
 * @throws Error for any other scheme, embedded credentials or a fragment.
 */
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
    throw new Error("Credentials in base URL are not allowed");
  }
  if (url.hash.length > 0) {
    throw new Error("Base URL must not contain a fragment");
  }
  return url;
}

/** Remove bearer tokens, JWTs and `token=...` style secrets from a message. */
export function redactSecrets(input: string): string {
  return input
    .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(
      /((?:access_token|refresh_token|id_token|token|api[-_]?key|apikey|password|secret|sig|signature|authorization|client_secret)=)[^&\s"',;]+/gi,
      "$1[redacted]"
    )
    .replace(/eyJ[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]{4,}\.[A-Za-z0-9_-]+/g, "[redacted]");
}

/** Return an error whose message is safe to log, preserving type where possible. */
export function redactError(error: unknown): unknown {
  if (error instanceof Error) {
    const safe = redactSecrets(error.message);
    if (safe === error.message) {
      return error;
    }
    const clone = new Error(safe);
    clone.name = error.name;
    return clone;
  }
  return error;
}

/** A bearer token, or an async provider used to refresh it. */
export type TokenSource = string | (() => Promise<string>);

/**
 * Single-flight token holder: concurrent callers share one in-flight refresh,
 * so a burst of 401 responses cannot stampede the token endpoint.
 */
export class SingleFlightToken {
  private value: string | null = null;
  private inflight: Promise<string> | null = null;
  private readonly refresh: () => Promise<string>;

  constructor(refresh: () => Promise<string>) {
    this.refresh = refresh;
  }

  /** Resolve the token, refreshing at most once across concurrent callers. */
  current(): Promise<string> {
    if (this.value !== null) {
      return Promise.resolve(this.value);
    }
    if (this.inflight === null) {
      this.inflight = this.refresh().then(
        (token: string): string => {
          this.value = token;
          this.inflight = null;
          return token;
        },
        (error: unknown): never => {
          this.inflight = null;
          throw error;
        }
      );
    }
    return this.inflight;
  }

  /** Drop the cached token so the next caller refreshes it. */
  invalidate(): void {
    this.value = null;
  }

  /**
   * Refresh only when `stale` is still the current token.
   *
   * Concurrent 401 handlers that all saw the same rejected token share a
   * single refresh instead of each starting their own.
   */
  refreshIfStale(stale: string): Promise<string> {
    if (this.value !== null && this.value !== stale) {
      return Promise.resolve(this.value);
    }
    this.invalidate();
    return this.current();
  }
}
