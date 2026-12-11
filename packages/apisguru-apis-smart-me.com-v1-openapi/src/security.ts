/**
 * Defence-in-depth primitives shared by the SDK client, the MCP server and the
 * red-team regression suite: URL and path validation, payload bounds, header
 * sanitisation, secret redaction and single-flight credential refresh.
 */

/** Largest serialised JSON body the client will send. */
export const MAX_BODY_BYTES = 1_048_576;
/** Deepest JSON nesting accepted for a request body. */
export const MAX_JSON_DEPTH = 32;
/** Longest single string, query value or JSON key accepted. */
export const MAX_STRING_LENGTH = 8192;
/** Largest number of entries accepted in one JSON container. */
export const MAX_CONTAINER_ENTRIES = 10_000;

const BLOCKED_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SECRET_KEY = /token|secret|password|passwd|authorization|api[-_]?key|credential|cookie|session/i;
const BEARER_TEXT = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi;
const PARAM_TEXT = /((?:token|secret|password|client_secret|api_key|access_token)=)[^&\s"]+/gi;

/** True for keys that can mutate an object prototype when assigned. */
export function isBlockedKey(key: string): boolean {
  return BLOCKED_KEYS.has(key);
}

function fullyDecode(raw: string): string {
  let current = raw;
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

/**
 * Validate and canonicalise a configured API root. Credentials, query strings,
 * fragments and non-HTTP schemes are rejected so a hostile `baseUrl` can never
 * redirect requests to an attacker-controlled origin.
 */
export function normalizeBaseUrl(raw: string): string {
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
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error("Base URL must not contain a query or a fragment");
  }
  const pathname = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
  return `${url.origin}${pathname}`;
}

/**
 * Reject endpoint templates that escape the configured origin: absolute URLs,
 * protocol-relative paths, backslashes (also percent-encoded) and dot segments.
 */
export function assertSafePath(path: string): void {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error(`Unsafe endpoint path rejected: ${redactText(path)}`);
  }
  const decoded = fullyDecode(path);
  if (
    path.includes("\\") ||
    decoded.includes("\\") ||
    CONTROL_CHARS.test(path) ||
    CONTROL_CHARS.test(decoded)
  ) {
    throw new Error(`Unsafe endpoint path rejected: ${redactText(path)}`);
  }
  for (const segment of decoded.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal rejected: ${redactText(path)}`);
    }
  }
}

/**
 * Encode one path parameter after proving it cannot traverse the URL. Both the
 * raw value and its percent-decoded forms (`..`, `%2e%2e`, `%2f`) are inspected.
 */
export function encodePathValue(name: string, value: string | number): string {
  const raw = String(value);
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Control character rejected in path parameter: ${name}`);
  }
  const decoded = fullyDecode(raw);
  if (CONTROL_CHARS.test(decoded)) {
    throw new Error(`Control character rejected in path parameter: ${name}`);
  }
  const normalized = decoded.replace(/\\/g, "/");
  if (normalized.startsWith("/")) {
    throw new Error(`Absolute path rejected in path parameter: ${name}`);
  }
  for (const segment of normalized.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error(`Path traversal rejected in path parameter: ${name}`);
    }
  }
  return encodeURIComponent(raw);
}

/** Drop prototype-polluting keys and bound every query value. */
export function toQueryEntries(query: Record<string, unknown> | undefined): [string, string][] {
  const entries: [string, string][] = [];
  for (const [key, value] of Object.entries(query ?? {})) {
    if (isBlockedKey(key)) {
      continue;
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    const text = String(value);
    if (text.length > MAX_STRING_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    entries.push([key, text]);
  }
  return entries;
}

/**
 * Deep-copy a JSON payload while dropping prototype-polluting keys and
 * enforcing depth, container and string bounds (oversized/deep-nesting DoS).
 */
export function sanitizeJson(value: unknown, depth = 0): unknown {
  if (depth > MAX_JSON_DEPTH) {
    throw new Error("JSON payload nesting too deep");
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_CONTAINER_ENTRIES) {
      throw new Error("JSON array too large");
    }
    return value.map((entry) => sanitizeJson(entry, depth + 1));
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_CONTAINER_ENTRIES) {
      throw new Error("JSON object too large");
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of entries) {
      if (isBlockedKey(key)) {
        continue;
      }
      if (key.length > 256) {
        throw new Error("JSON key too long");
      }
      Object.defineProperty(out, key, {
        value: sanitizeJson(entry, depth + 1),
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    return out;
  }
  if (typeof value === "string" && value.length > MAX_STRING_LENGTH * 16) {
    throw new Error("JSON string too long");
  }
  return value;
}

/** Sanitise and serialise a request body, rejecting oversized payloads. */
export function serializeBody(body: unknown): string {
  const payload = JSON.stringify(sanitizeJson(body));
  if (payload === undefined) {
    throw new Error("Request body is not serialisable");
  }
  if (new TextEncoder().encode(payload).length > MAX_BODY_BYTES) {
    throw new Error("Request body too large");
  }
  return payload;
}

/** Reject header names outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\0]/.test(value) || CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Mask bearer/basic credentials and `token=` style pairs inside free text. */
export function redactText(text: string): string {
  return text.replace(BEARER_TEXT, "$1 [redacted]").replace(PARAM_TEXT, "$1[redacted]");
}

/** Recursively mask secret-looking fields so errors never carry a token. */
export function redactSecrets(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return "[redacted]";
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactSecrets(entry, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      Object.defineProperty(out, key, {
        value: SECRET_KEY.test(key) ? "[redacted]" : redactSecrets(entry, depth + 1),
        enumerable: true,
        configurable: true,
        writable: true,
      });
    }
    return out;
  }
  if (typeof value === "string") {
    return redactText(value);
  }
  return value;
}

/** Bound a free-form value before it is embedded in an error message. */
export function truncate(raw: string, limit = 64): string {
  return raw.length > limit ? `${raw.slice(0, limit)}[truncated]` : raw;
}

/** Redact and bound an error message before it reaches a log or a tool result. */
export function safeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown error";
  return truncate(redactText(raw), 512);
}

/** Bounded, redacted echo of a hostile value for diagnostics. */
export function describeHostileValue(raw: string): string {
  return truncate(redactText(raw.replace(CONTROL_CHARS, "[control]")));
}

/**
 * Collapse concurrent callers onto one in-flight task, so a burst of 401
 * responses triggers exactly one OAuth token refresh (no refresh race).
 */
export class SingleFlight {
  private inFlight: Promise<void> | null = null;

  run(task: () => Promise<void>): Promise<void> {
    if (this.inFlight === null) {
      this.inFlight = task().finally(() => {
        this.inFlight = null;
      });
    }
    return this.inFlight;
  }

  /** True while a task is running. */
  get pending(): boolean {
    return this.inFlight !== null;
  }
}
