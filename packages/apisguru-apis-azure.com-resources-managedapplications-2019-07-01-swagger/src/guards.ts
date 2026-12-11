/**
 * Hostile-input guards shared by the SDK client and the MCP server.
 *
 * Every helper is dependency-free and fails closed: instead of silently
 * sanitising dangerous input it rejects it with a descriptive error.
 */

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

const MAX_SEGMENT_LENGTH = 512;
const MAX_ID_LENGTH = 4096;

/** Nesting and node ceilings applied to untrusted JSON payloads. */
export interface PayloadLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
}

/** Default payload ceilings used by the SDK and the MCP schemas. */
export const DEFAULT_PAYLOAD_LIMITS: PayloadLimits = { maxDepth: 32, maxNodes: 4096 };

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function hasTraversal(value: string): boolean {
  for (const candidate of [value, decodeOnce(value)]) {
    if (/(^|[\\/])\.\.?([\\/]|$)/.test(candidate)) {
      return true;
    }
    if (candidate.includes("\\")) {
      return true;
    }
  }
  return false;
}

/**
 * Validate a configured API root: only http(s), no embedded credentials (which
 * would let a caller redirect the bearer token to an attacker-controlled host),
 * no control characters, and no query or fragment.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  if (CONTROL_CHARS.test(baseUrl)) {
    throw new Error("Invalid control character in base URL");
  }
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    throw new Error("Credentials are not allowed in base URL");
  }
  if (parsed.search.length > 0 || parsed.hash.length > 0) {
    throw new Error("Query and fragment are not allowed in base URL");
  }
  return parsed;
}

/** Encode one path parameter, rejecting traversal, control characters and oversized values. */
export function encodePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${label}`);
  }
  if (hasTraversal(value)) {
    throw new Error(`Path traversal rejected in path parameter: ${label}`);
  }
  try {
    return encodeURIComponent(value);
  } catch {
    throw new Error(`Invalid path parameter encoding: ${label}`);
  }
}

/**
 * Normalise a fully qualified ARM resource id into an absolute path while
 * refusing dot segments, encoded dot segments and backslashes so the request can
 * never escape the configured origin or climb out of its resource scope.
 */
export function normalizeResourceId(applicationId: string): string {
  if (applicationId.length === 0) {
    throw new Error("Missing required path parameter: applicationId");
  }
  if (applicationId.length > MAX_ID_LENGTH) {
    throw new Error("Path parameter too long: applicationId");
  }
  if (CONTROL_CHARS.test(applicationId)) {
    throw new Error("Invalid control character in path parameter: applicationId");
  }
  const segments: string[] = [];
  for (const raw of applicationId.split("/")) {
    if (raw.length === 0) {
      continue;
    }
    const decoded = decodeOnce(raw);
    if (hasTraversal(raw) || raw === "." || raw === ".." || decoded === "." || decoded === "..") {
      throw new Error("Path traversal rejected in path parameter: applicationId");
    }
    if (CONTROL_CHARS.test(decoded)) {
      throw new Error("Invalid control character in path parameter: applicationId");
    }
    segments.push(raw);
  }
  if (segments.length === 0) {
    throw new Error("Missing required path parameter: applicationId");
  }
  return `/${segments.join("/")}`;
}

/** Reject CRLF and NUL sequences before a value reaches the `Headers` object. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that could smuggle a second header line. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

function inspect(value: unknown, depth: number, limits: PayloadLimits, budget: { nodes: number }): void {
  budget.nodes += 1;
  if (budget.nodes > limits.maxNodes) {
    throw new Error("Payload rejected: too many nodes");
  }
  if (depth > limits.maxDepth) {
    throw new Error("Payload rejected: nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      inspect(item, depth + 1, limits, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (UNSAFE_KEYS.has(key)) {
        throw new Error(`Unsafe object key rejected: ${key}`);
      }
      inspect(entry, depth + 1, limits, budget);
    }
  }
}

/**
 * Walk an untrusted JSON value once, rejecting prototype-polluting keys,
 * excessive nesting and runaway payload sizes before it is serialised.
 */
export function assertSafePayload(value: unknown, limits: PayloadLimits = DEFAULT_PAYLOAD_LIMITS): void {
  inspect(value, 0, limits, { nodes: 0 });
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /(?:access_token|refresh_token|id_token|client_secret|sig|code)=[^&\s"']+/gi,
];

/** Strip bearer tokens and OAuth parameters out of anything that becomes a message. */
export function redactSecrets(message: string, secret?: string): string {
  let out = message;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match) => {
      const separator = match.indexOf("=");
      if (separator > 0) {
        return `${match.slice(0, separator + 1)}[redacted]`;
      }
      return "Bearer [redacted]";
    });
  }
  if (secret !== undefined && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

/**
 * Coalesce concurrent calls into one in-flight promise so a burst of requests
 * triggers exactly one OAuth refresh instead of a thundering herd.
 */
export function createSingleFlight<T>(factory: () => Promise<T>): () => Promise<T> {
  let inflight: Promise<T> | null = null;
  return (): Promise<T> => {
    if (inflight === null) {
      inflight = factory().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };
}

/** True when an object key could pollute `Object.prototype` if merged blindly. */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Reject control characters (CRLF, NUL) in a free-form string parameter. */
export function hasControlChars(value: string): boolean {
  return CONTROL_CHARS.test(value);
}

/** True when a value contains a dot segment, encoded dot segment or backslash. */
export function containsTraversal(value: string): boolean {
  return hasTraversal(value);
}
