/**
 * Security primitives shared by the SDK client and the MCP tool layer.
 *
 * Covers the hostile input classes a public API surface must survive:
 * origin override / SSRF, path traversal, header (CRLF) injection,
 * prototype pollution, oversized or deeply nested payloads, and credential
 * leakage into error messages.
 */

/** Maximum nesting depth accepted for any request payload. */
export const MAX_INPUT_DEPTH = 16;

/** Maximum number of nodes accepted for any request payload. */
export const MAX_INPUT_NODES = 5_000;

/** Maximum length of a single string value. */
export const MAX_STRING_LENGTH = 200_000;

/** Keys that can mutate an object prototype. */
export const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** Control characters that would split or terminate a header. */
const HEADER_BREAK = /[\r\n\u0000]/;

/** Operation identifiers are plain words: `GetEventPrediction`. */
const OPERATION_ID = /^[A-Za-z0-9_]+$/;

/** Control characters that must never appear in a request path. */
const PATH_CONTROL = /[\u0000-\u001f\u007f]/;

function decodeFully(raw: string): string {
  let current = raw;
  for (let i = 0; i < 3; i += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      throw new Error("Malformed percent-encoding in path (blocked)");
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/**
 * Validates a request path against origin override and traversal attacks.
 *
 * The path is decoded up to three times (so `%2e%2e`, `%252e%252e` and
 * `%2f%2f` cannot hide), backslashes are normalised to slashes, and any
 * `..`/`.` segment, protocol-relative prefix or control character is refused.
 * The original path is returned so callers keep the exact encoding.
 */
export function assertSafePath(rawPath: string): string {
  if (PATH_CONTROL.test(rawPath)) {
    throw new Error("Control character in path (blocked)");
  }
  const decoded = decodeFully(rawPath).replace(/\\/g, "/");
  if (decoded.startsWith("//")) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const segment of decoded.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Path traversal blocked");
    }
  }
  return rawPath;
}

/** Validates and returns a header name. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validates and returns a header value, refusing CRLF/NUL injection. */
export function sanitizeHeaderValue(value: string): string {
  if (HEADER_BREAK.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validates an operation identifier used in the `X-Amz-Target` header. */
export function sanitizeOperationId(operationId: string): string {
  if (!OPERATION_ID.test(operationId)) {
    throw new Error("Invalid operation identifier");
  }
  return operationId;
}

/**
 * Parses a base URL, refusing non-HTTP schemes and embedded credentials so a
 * hostile configuration cannot redirect traffic or leak secrets.
 */
export function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

interface GuardState {
  nodes: number;
}

function walk(value: unknown, depth: number, state: GuardState): void {
  state.nodes += 1;
  if (state.nodes > MAX_INPUT_NODES) {
    throw new Error("Payload too large (node limit exceeded)");
  }
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (typeof value === "string") {
    if (value.length > MAX_STRING_LENGTH) {
      throw new Error("Payload string too long");
    }
    return;
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      walk(item, depth + 1, state);
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new Error(`Prototype pollution blocked: ${key}`);
    }
    walk(record[key], depth + 1, state);
  }
}

/**
 * Rejects prototype-polluting keys (`__proto__`, `constructor`, `prototype`),
 * oversized payloads and deeply nested payloads in one traversal.
 */
export function assertSafeInput(value: unknown): void {
  walk(value, 0, { nodes: 0 });
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi,
  /((?:aws_?)?(?:secret|session)[_-]?access[_-]?key["'\s:=]+)[A-Za-z0-9/+=]{16,}/gi,
  /((?:access|refresh|id|session)[_-]?token["'\s:=]+)[A-Za-z0-9._~+/=-]{8,}/gi,
  /((?:x-amz-security-token|authorization)["'\s:=]+)[A-Za-z0-9._~+/=-]{8,}/gi,
  /(akia|asia)[0-9a-z]{16}/gi,
];

/** Masks credential-shaped substrings so errors never echo a token. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match: string, prefix?: string) =>
      typeof prefix === "string" ? `${prefix}[REDACTED]` : "[REDACTED]"
    );
  }
  return out;
}
