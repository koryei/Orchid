/**
 * Input hardening shared by the SDK client and the MCP server.
 *
 * Every helper either returns a sanitised value or throws, so a hostile input
 * is refused before it can reach `fetch`, a header or a Zod schema.
 */

/** Keys that would pollute `Object.prototype` when merged into a plain object. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const ENCODED_TRAVERSAL = /%(2e|2f|5c)/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/;
const QUERY_KEY = /^[A-Za-z0-9_.\-]+$/;
const PARAM_NAME = /^[A-Za-z0-9_.\-[\]]+$/;

/** Maximum nesting depth accepted in a JSON payload. */
export const MAX_JSON_DEPTH = 8;
/** Maximum number of values accepted in a JSON payload. */
export const MAX_JSON_NODES = 2000;
/** Maximum number of characters accepted in a JSON payload. */
export const MAX_JSON_CHARS = 100_000;
/** Maximum length of a single string field accepted by an MCP schema. */
export const MAX_FIELD_LENGTH = 4096;
/** Maximum number of entries accepted by a filter or sort object. */
export const MAX_OBJECT_ENTRIES = 32;

/** Reject a base URL that could redirect requests to another origin. */
export function assertSafeBaseUrl(baseUrl: string): void {
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  if (parsed.hash !== "") {
    throw new Error("Base URL must not contain a fragment");
  }
}

/** Is a key one of the prototype-pollution keys? */
export function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

/** Reject traversal, encoded separators and control characters in a path. */
export function assertSafePath(path: string): void {
  if (CONTROL_CHARS.test(path) || path.includes("\\")) {
    throw new Error("Invalid character in request path");
  }
  if (ENCODED_TRAVERSAL.test(path)) {
    throw new Error("Encoded path traversal rejected");
  }
  for (const segment of path.split("/")) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal rejected");
    }
  }
}

/** Reject prototype-pollution keys and query-string metacharacters. */
export function assertSafeQueryKey(key: string): void {
  if (UNSAFE_KEYS.has(key)) {
    throw new Error("Unsafe query key rejected");
  }
  if (!QUERY_KEY.test(key)) {
    throw new Error("Invalid query key");
  }
}

/** Reject an unsafe deep-object parameter name such as `filter[__proto__]`. */
export function assertSafeParamName(name: string): void {
  if (CONTROL_CHARS.test(name) || /[&=#]/.test(name)) {
    throw new Error("Invalid query parameter name");
  }
  if (!PARAM_NAME.test(name)) {
    throw new Error("Invalid query parameter name");
  }
  for (const segment of name.split(/[[\]]/)) {
    if (isUnsafeKey(segment)) {
      throw new Error("Unsafe query key rejected");
    }
  }
}

/** Reject CRLF and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Reject a header name that is not an RFC 7230 token. */
export function assertSafeHeaderName(name: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
}

/**
 * Measure a JSON payload iteratively (never recursively, so a hostile deeply
 * nested document cannot overflow the stack) and report the first limit it
 * breaks, or `null` when the payload is within bounds.
 */
export function checkJsonBounds(value: unknown): string | null {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 1 }];
  let nodes = 0;
  let chars = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_JSON_NODES) {
      return `payload exceeds ${MAX_JSON_NODES} values`;
    }
    if (item.depth > MAX_JSON_DEPTH) {
      return `payload nesting exceeds ${MAX_JSON_DEPTH} levels`;
    }
    const node: unknown = item.node;
    if (typeof node === "string") {
      chars += node.length;
    } else if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: item.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        if (UNSAFE_KEYS.has(key)) {
          return "unsafe key rejected";
        }
        chars += key.length;
        stack.push({ node: child, depth: item.depth + 1 });
      }
    }
    if (chars > MAX_JSON_CHARS) {
      return `payload exceeds ${MAX_JSON_CHARS} characters`;
    }
  }
  return null;
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [redacted]"],
  [/([?&](?:token|access_token|api_key|secret)=)[^&\s]+/gi, "$1[redacted]"],
  [/(https?:\/\/)[^/\s:@]+:[^/\s@]+@/gi, "$1[redacted]@"],
  [/((?:authorization|x-api-key|api-key)["']?\s*[:=]\s*)["']?[^\s"',}]+/gi, "$1[redacted]"],
  [/(\b(?:token|secret|password|api[_-]?key)\b\s*[:=]?\s*)[A-Za-z0-9._~+/-]{8,}/gi, "$1[redacted]"],
];

/**
 * Remove credentials from a message before it is shown to a caller or logged.
 * Known secrets are removed verbatim; common credential shapes are masked.
 */
export function redactSecrets(message: string, secrets: readonly string[] = []): string {
  let out = message;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}
