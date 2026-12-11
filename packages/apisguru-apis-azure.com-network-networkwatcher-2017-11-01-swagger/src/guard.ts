/**
 * Hardening primitives shared by the SDK client, the MCP server and the path
 * templating layer: SSRF containment, path-segment validation, header
 * injection rejection, prototype-pollution sanitising, payload limits,
 * secret redaction and single-flight token refresh.
 */

const MAX_SEGMENT_LENGTH = 1024;
const MAX_HEADER_NAME_LENGTH = 64;
const MAX_HEADER_VALUE_LENGTH = 8192;
const MAX_DEFAULT_DEPTH = 32;
const MAX_DEFAULT_NODES = 50_000;

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const DOT_SEGMENT = /(?:^|[/\\])\.\.?(?:[/\\]|$)/;
const DOUBLE_ENCODED = /%(?:2e|2f|5c|00)/i;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const BEARER_TOKEN = /[Bb]earer\s+[A-Za-z0-9._~+/=-]{4,}/g;
const SECRET_PAIR =
  /\b(?:access_token|refresh_token|token|secret|password|authorization|api[-_]?key)["']?\s*[=:]\s*["']?[^"'\s,;&]+/gi;

/** Validate and normalise an API root URL, rejecting SSRF-friendly shapes. */
export function assertSafeBaseUrl(raw: string): string {
  if (CONTROL_CHARS.test(raw) || raw.includes("\\")) {
    throw new Error("Invalid base URL");
  }
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Invalid base URL: ${raw.slice(0, 64)}`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  if (DOT_SEGMENT.test(url.pathname)) {
    throw new Error("Base URL must not contain path traversal segments");
  }
  return raw;
}

/** Reject absolute, relative, traversal or control-character paths. */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path) || path.includes("\\") || DOT_SEGMENT.test(path)) {
    throw new Error("Unsafe path rejected");
  }
}

/** Validate one path parameter and return its URL-encoded form. */
export function assertSafePathSegment(name: string, value: string): string {
  if (value.length > MAX_SEGMENT_LENGTH) {
    throw new Error(`Path parameter too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  if (value.includes("\\") || DOUBLE_ENCODED.test(value)) {
    throw new Error(`Path traversal sequence rejected in path parameter: ${name}`);
  }
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    decoded = value;
  }
  if (decoded.includes("\\") || CONTROL_CHARS.test(decoded) || DOUBLE_ENCODED.test(decoded)) {
    throw new Error(`Path traversal sequence rejected in path parameter: ${name}`);
  }
  if (DOT_SEGMENT.test(decoded)) {
    throw new Error(`Path traversal sequence rejected in path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header pair, rejecting CRLF injection and malformed names. */
export function assertSafeHeader(name: string, value: string): string {
  if (name.length === 0 || name.length > MAX_HEADER_NAME_LENGTH || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error(`Header value too long: ${name}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

/** Remove every secret-like fragment from a message before it is surfaced. */
export function redact(text: string): string {
  return text.replace(BEARER_TOKEN, "Bearer [REDACTED]").replace(SECRET_PAIR, "[REDACTED]");
}

interface WalkState {
  nodes: number;
}

function walkJson(
  value: unknown,
  depth: number,
  maxDepth: number,
  maxNodes: number,
  state: WalkState
): unknown {
  state.nodes += 1;
  if (state.nodes > maxNodes) {
    throw new Error("Payload rejected: too many nodes");
  }
  if (depth > maxDepth) {
    throw new Error("Payload rejected: nesting too deep");
  }
  if (Array.isArray(value)) {
    const items: unknown[] = [];
    for (const item of value) {
      items.push(walkJson(item, depth + 1, maxDepth, maxNodes, state));
    }
    return items;
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        continue;
      }
      out[key] = walkJson(entry, depth + 1, maxDepth, maxNodes, state);
    }
    return out;
  }
  return value;
}

/**
 * Deep-copy a JSON value while dropping prototype-polluting keys and
 * enforcing depth/node budgets so hostile payloads cannot exhaust the stack.
 */
export function sanitizeJson(
  value: unknown,
  maxDepth: number = MAX_DEFAULT_DEPTH,
  maxNodes: number = MAX_DEFAULT_NODES
): unknown {
  return walkJson(value, 0, maxDepth, maxNodes, { nodes: 0 });
}

/** Single-flight bearer token cache: concurrent callers share one refresh. */
export class TokenCache {
  private value: string | undefined;

  private pending: Promise<string> | undefined;

  private readonly provider: () => Promise<string>;

  constructor(provider: () => Promise<string>) {
    this.provider = provider;
  }

  get(): Promise<string> {
    if (this.value !== undefined) {
      return Promise.resolve(this.value);
    }
    if (this.pending === undefined) {
      this.pending = this.provider().then(
        (token: string) => {
          this.value = token;
          this.pending = undefined;
          return token;
        },
        (error: unknown) => {
          this.pending = undefined;
          throw error;
        }
      );
    }
    return this.pending;
  }

  /** Drop the cached token (for example after a 401) so the next call refreshes. */
  invalidate(): void {
    this.value = undefined;
  }
}
