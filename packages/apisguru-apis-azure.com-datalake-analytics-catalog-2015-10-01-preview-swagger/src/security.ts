/**
 * Pure, dependency-free hardening helpers shared by the SDK client and the
 * semantic MCP server: origin pinning, path-segment validation, header
 * validation, prototype-pollution guards and input-size limits.
 */

/** Object keys that can reach `Object.prototype` when merged into a target. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** C0 control characters plus DEL, the injection surface for headers and paths. */
const CONTROL = /[\u0000-\u001f\u007f]/;
/** Percent-encoded dot segments and separators that survive a single decode. */
const ENCODED_SEPARATOR = /%(?:2e|2f|5c|00)/i;
/** RFC 7230 token characters. */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
/** Hop-by-hop or authority headers that must never come from caller options. */
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set([
  "connection",
  "content-length",
  "host",
  "keep-alive",
  "proxy-authorization",
  "proxy-connection",
  "te",
  "trailer",
  "transfer-encoding",
  "upgrade",
]);
/** Azure Data Lake Analytics account names are short DNS labels. */
const ACCOUNT = /^[A-Za-z0-9][A-Za-z0-9-]{0,62}$/;
/** Largest accepted request path. */
const MAX_PATH = 2048;
/** Largest accepted nesting depth for caller supplied structures. */
export const MAX_DEPTH = 32;

/** Validate an account name before it is interpolated into a host. */
export function assertAccountName(name: string): string {
  if (typeof name !== "string" || !ACCOUNT.test(name)) {
    throw new Error("Invalid account name");
  }
  return name;
}

/** Validate a caller supplied header name. */
export function assertHeaderName(name: string): string {
  if (typeof name !== "string" || !HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Forbidden header: ${name.toLowerCase()}`);
  }
  return name;
}

/** Validate a header value against CRLF and control-character injection. */
export function assertHeaderValue(value: string): string {
  if (typeof value !== "string" || CONTROL.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate one path template parameter value. */
export function assertPathSegment(key: string, value: string | undefined): string {
  if (value === undefined || value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  if (CONTROL.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  if (value.includes("/") || value.includes("\\")) {
    throw new Error("Encoded path separator rejected");
  }
  if (ENCODED_SEPARATOR.test(value)) {
    throw new Error("Encoded path separator rejected");
  }
  return value;
}

/** Validate an assembled request path and return it rooted at `/`. */
export function assertSafePath(path: string): string {
  if (typeof path !== "string" || path.length === 0 || path.length > MAX_PATH) {
    throw new Error("Invalid request path");
  }
  if (CONTROL.test(path) || path.includes("\\") || path.startsWith("//")) {
    throw new Error("Invalid request path");
  }
  for (const segment of path.split("/")) {
    const lower = segment.toLowerCase();
    if (
      lower === "." ||
      lower === ".." ||
      lower === "%2e" ||
      lower === ".%2e" ||
      lower === "%2e." ||
      lower === "%2e%2e"
    ) {
      throw new Error("Path traversal segment rejected");
    }
  }
  return path.startsWith("/") ? path : `/${path}`;
}

/** Parse and validate a base URL, pinning it to a plain HTTP(S) origin. */
export function assertBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (!/^https?:$/.test(url.protocol)) {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/** Recursively reject prototype-polluting keys and excessive nesting. */
export function assertSafeKeys(value: unknown, depth = 0): void {
  if (depth > MAX_DEPTH) {
    throw new Error("Input nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeKeys(item, depth + 1);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe object key rejected: ${key}`);
    }
    assertSafeKeys(record[key], depth + 1);
  }
}

/** Bounded structural inspection for untrusted MCP tool input. */
export interface InputLimits {
  readonly maxDepth: number;
  readonly maxNodes: number;
  readonly maxString: number;
}

/** Default MCP input limits. */
export const DEFAULT_LIMITS: InputLimits = { maxDepth: 16, maxNodes: 1024, maxString: 4096 };

/** Throw when an input exceeds limits, nests too deeply or carries unsafe keys. */
export function assertBoundedInput(input: unknown, limits: InputLimits = DEFAULT_LIMITS): void {
  const state = { nodes: 0 };
  walk(input, 0, limits, state);
}

function walk(value: unknown, depth: number, limits: InputLimits, state: { nodes: number }): void {
  if (depth > limits.maxDepth) {
    throw new Error("Input exceeds maximum nesting depth");
  }
  state.nodes += 1;
  if (state.nodes > limits.maxNodes) {
    throw new Error("Input exceeds maximum node count");
  }
  if (typeof value === "string") {
    if (value.length > limits.maxString) {
      throw new Error("Input string exceeds maximum length");
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, depth + 1, limits, state);
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Unsafe object key rejected: ${key}`);
    }
    walk(record[key], depth + 1, limits, state);
  }
}

/** Truncate untrusted text before it is echoed in an error message. */
export function truncate(text: string, max = 300): string {
  return text.length > max ? `${text.slice(0, max)}` : text;
}
