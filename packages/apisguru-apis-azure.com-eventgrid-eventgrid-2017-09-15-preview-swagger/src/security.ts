/**
 * Hostile-input hardening used by both the SDK client and the MCP server.
 *
 * Every helper is pure, deterministic and dependency free so it can run in
 * any JavaScript runtime. Messages never echo the offending value, because
 * the offending value may be a credential.
 */

/** Maximum length accepted for a header value. */
export const MAX_HEADER_LENGTH = 8192;
/** Maximum length accepted for a single path or query parameter. */
export const MAX_PARAM_LENGTH = 1024;
/** Maximum nesting depth accepted for structured input. */
export const MAX_DEPTH = 32;
/** Maximum number of nodes accepted for structured input. */
export const MAX_NODES = 20_000;

const ALLOWED_PROTOCOLS = new Set<string>(["http:", "https:"]);
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const CRLF = /[\r\n]/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const TRAVERSAL_MARKERS = ["..", "%2e", "%2f", "%5c", "\\", "//"];
const PRIVATE_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".lan", ".home.arpa"];

function isPrivateIpv4(host: string): boolean {
  const match = IPV4.exec(host);
  if (!match) {
    return false;
  }
  const octets = match.slice(1, 5).map((part) => Number(part));
  const a = octets[0] ?? -1;
  const b = octets[1] ?? -1;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

function isLoopbackOrUnspecified(host: string): boolean {
  return host === "::1" || host === "::";
}

/**
 * Reject hosts that cannot be a public Azure management endpoint:
 * loopback, link-local, private ranges, cloud metadata addresses and
 * internal-only DNS suffixes.
 */
export function assertSafeHost(hostname: string): string {
  const host = hostname.trim().toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
  if (host.length === 0) {
    throw new Error("Host is empty");
  }
  if (CONTROL_CHARS.test(host) || /[\s/\\@?#]/.test(host)) {
    throw new Error("Host contains forbidden characters");
  }
  if (host === "localhost" || isLoopbackOrUnspecified(host) || isPrivateIpv4(host)) {
    throw new Error("Host is private or loopback (SSRF blocked)");
  }
  if (host === "metadata.google.internal" || host === "metadata") {
    throw new Error("Host is a cloud metadata endpoint (SSRF blocked)");
  }
  if (PRIVATE_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))) {
    throw new Error("Host is an internal domain (SSRF blocked)");
  }
  if (host.endsWith(".in-addr.arpa") || host.endsWith(".ip6.arpa")) {
    throw new Error("Host is a reverse DNS name (SSRF blocked)");
  }
  if (host.includes(":")) {
    return host;
  }
  for (const label of host.split(".")) {
    if (label.length === 0 || label.length > 63 || !HOST_LABEL.test(label)) {
      throw new Error("Host is malformed");
    }
  }
  return host;
}

/**
 * Validate an SDK base URL: absolute http(s) URL with a safe public host and
 * no embedded credentials, query string or fragment.
 */
export function assertSafeBaseUrl(value: string): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Base URL is not a valid absolute URL");
  }
  if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not carry a query string or fragment");
  }
  assertSafeHost(url.hostname);
  return url;
}

/**
 * Reject path segments that try to escape the requested resource through
 * traversal, encoded separators, null bytes, backslashes or protocol-relative
 * prefixes.
 */
export function assertSafePathSegment(value: string, label = "path parameter"): string {
  if (value.length === 0) {
    throw new Error(`Missing required ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new Error(`${label} exceeds ${MAX_PARAM_LENGTH} characters`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`${label} contains control characters`);
  }
  const lowered = value.toLowerCase();
  for (const marker of TRAVERSAL_MARKERS) {
    if (lowered.includes(marker)) {
      throw new Error(`${label} contains a path traversal sequence`);
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    throw new Error(`${label} must not carry a URL scheme`);
  }
  return value;
}

/** Validate a single header value against CRLF injection and control bytes. */
export function sanitizeHeaderValue(value: string, label = "header value"): string {
  if (CRLF.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in ${label}`);
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new Error(`${label} exceeds ${MAX_HEADER_LENGTH} characters`);
  }
  return value;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a bearer token before it is placed in an Authorization header. */
export function sanitizeAccessToken(token: string): string {
  sanitizeHeaderValue(token, "access token");
  if (/\s/.test(token)) {
    throw new Error("Access token must not contain whitespace");
  }
  return token;
}

/** Validate an `api-version` style query value. */
export function sanitizeApiVersion(value: string): string {
  if (!/^[0-9A-Za-z][0-9A-Za-z.-]{0,63}$/.test(value)) {
    throw new Error("Invalid api-version value");
  }
  return value;
}

/**
 * Structural guard against prototype pollution and denial of service:
 * walks the value iteratively, rejects `__proto__` / `constructor` /
 * `prototype` keys, cyclic references, excessive depth and excessive size.
 */
export function assertSafeStructure(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Payload exceeds ${MAX_NODES} nodes`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload exceeds nesting depth ${MAX_DEPTH}`);
    }
    if (node === null || typeof node !== "object") {
      continue;
    }
    const object = node as object;
    if (seen.has(object)) {
      throw new Error("Payload contains a cyclic reference");
    }
    seen.add(object);
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(object)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Payload contains a forbidden key: ${key}`);
      }
      stack.push({ node: (object as Record<string, unknown>)[key], depth: depth + 1 });
    }
  }
}

/** True when the value carries an own `__proto__` / `constructor` / `prototype` key. */
export function hasPollutedKeys(value: unknown): boolean {
  if (value === null || typeof value !== "object") {
    return false;
  }
  return Object.keys(value as object).some((key) => FORBIDDEN_KEYS.has(key));
}

/** Detached copy of a JSON-ish value with all object prototypes reset to null. */
export function toSafeJsonValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => toSafeJsonValue(item));
  }
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    Object.defineProperty(out, key, {
      value: toSafeJsonValue(item),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return out;
}

/** Strip `user:password@` credentials from a URL for logging. */
export function redactUrl(value: string): string {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    const query = url.searchParams.has("sig") || url.searchParams.has("token") ? "?redacted" : url.search;
    return `${url.origin}${url.pathname}${query}`;
  } catch {
    return "[unparseable-url]";
  }
}

/** Redact bearer tokens, SAS signatures and key material from a message. */
export function redactSecrets(message: string): string {
  return message
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[redacted]")
    .replace(/((?:sig|token|key|secret|password|access_token)=)[^&\s"']+/gi, "$1[redacted]")
    .replace(/([A-Za-z0-9+/]{32,}={0,2})/g, "[redacted]");
}

/**
 * Single-flight refresh gate: at most one refresh runs at a time and the
 * burst budget is refilled per window, so concurrent 401s cannot stampede
 * the identity endpoint or leak multiple tokens.
 */
export class RefreshGate {
  private readonly capacity: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private tokens: number;
  private lastRefill: number;
  private inFlight = 0;
  private shared: Promise<unknown> | null = null;

  constructor(capacity = 1, windowMs = 1000, now: () => number = Date.now) {
    this.capacity = capacity;
    this.windowMs = windowMs;
    this.now = now;
    this.tokens = capacity;
    this.lastRefill = now();
  }

  /** Number of refreshes currently awaiting completion. */
  get pending(): number {
    return this.inFlight;
  }

  private refill(): void {
    const current = this.now();
    const elapsed = current - this.lastRefill;
    if (elapsed >= this.windowMs) {
      const windows = Math.floor(elapsed / this.windowMs);
      this.tokens = Math.min(this.capacity, this.tokens + windows);
      this.lastRefill += windows * this.windowMs;
    }
  }

  /** Reserve one refresh slot, or return false when the budget is exhausted. */
  tryAcquire(): boolean {
    this.refill();
    if (this.inFlight >= this.capacity || this.tokens <= 0) {
      return false;
    }
    this.tokens -= 1;
    this.inFlight += 1;
    return true;
  }

  /** Release a reserved slot and return the token to the burst budget. */
  release(): void {
    if (this.inFlight > 0) {
      this.inFlight -= 1;
      this.tokens = Math.min(this.capacity, this.tokens + 1);
    }
  }

  /** Run `task` once, sharing the in-flight promise with concurrent callers. */
  run<T>(task: () => Promise<T>): Promise<T> {
    if (this.shared !== null) {
      return this.shared as Promise<T>;
    }
    if (!this.tryAcquire()) {
      return Promise.reject(new Error("Concurrent refresh blocked"));
    }
    const promise = task().finally(() => {
      this.release();
      this.shared = null;
    });
    this.shared = promise;
    return promise;
  }
}
