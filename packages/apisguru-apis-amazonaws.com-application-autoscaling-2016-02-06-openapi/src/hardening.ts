/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper is pure and dependency free so it can be tree-shaken into the
 * SDK bundle: header sanitising (CRLF), URL parameter encoding (path
 * traversal / CRLF in query values), prototype-pollution safe JSON parsing,
 * bounded iterative traversal (ReDoS / deep-nesting denial of service),
 * origin pinning (SSRF) and secret redaction for error messages.
 */

/** Maximum length of a single header name or value. */
export const MAX_HEADER_LENGTH = 8192;

/** Maximum JSON payload length accepted by the SDK and the MCP server. */
export const MAX_PAYLOAD_LENGTH = 1_048_576;

/** Maximum nesting depth accepted for JSON payloads and MCP inputs. */
export const MAX_NESTING_DEPTH = 32;

/** Maximum number of values visited while walking one payload. */
export const MAX_TRAVERSAL_NODES = 20_000;

/** Header names that may never be set by a caller. */
const FORBIDDEN_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "upgrade",
  "te",
  "trailer",
]);

/** Keys that can mutate an object prototype when assigned. */
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Traversal reasons returned by {@link inspectValue}. */
export type InspectionFailure = "too-deep" | "too-large" | "polluted-key";

/** Outcome of a bounded payload inspection. */
export type Inspection =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: InspectionFailure };

/**
 * Accepts a header name or value only when it is a single safe line.
 *
 * Rejects CR/LF (header splitting), NUL and other control characters, and
 * over-long values.
 */
export function sanitizeHeaderValue(value: string): string {
  if (typeof value !== "string") {
    throw new TypeError("Header value must be a string");
  }
  if (value.length > MAX_HEADER_LENGTH) {
    throw new RangeError(`Header value must be at most ${MAX_HEADER_LENGTH} characters`);
  }
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  return value;
}

/** Rejects header names that would override transport-level headers. */
export function assertHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/.test(name)) {
    throw new TypeError("Invalid header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Header ${name} is managed by the SDK and cannot be overridden`);
  }
  return name;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Returns true when a value hides a `.` / `..` segment or a CRLF sequence.
 *
 * The value is decoded up to three times, so single (`%2e%2e`), double
 * (`%252e%252e`) and triple encoded traversal is caught, and backslashes are
 * treated as separators for Windows-style paths.
 */
export function hasTraversal(value: string): boolean {
  let probe = value;
  for (let pass = 0; pass < 4; pass += 1) {
    if (/[\r\n]/.test(probe)) {
      return true;
    }
    const normalised = probe.replace(/\\/g, "/").toLowerCase();
    if (normalised.split("/").some((segment) => segment === "." || segment === "..")) {
      return true;
    }
    const decoded = safeDecode(probe);
    if (decoded === probe) {
      return false;
    }
    probe = decoded;
  }
  return false;
}

/** Accepts a path template only when it is a single, traversal-free line. */
export function encodePath(path: string): string {
  if (/[\r\n]/.test(path)) {
    throw new Error("Invalid CRLF sequence in path");
  }
  if (hasTraversal(path)) {
    throw new Error("Path traversal sequence is not allowed in a request path");
  }
  return path;
}

/** Accepts a query value only when it is a single line without traversal. */
export function encodeQueryValue(key: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in query parameter ${key}`);
  }
  if (hasTraversal(value)) {
    throw new Error(`Path traversal sequence is not allowed in query parameter ${key}`);
  }
  return value;
}

/** Pins a request URL to the configured base origin (SSRF defence). */
export function assertSameOrigin(base: URL, candidate: URL): URL {
  if (candidate.protocol !== "https:" && candidate.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${candidate.protocol}`);
  }
  if (candidate.username !== "" || candidate.password !== "") {
    throw new Error("URL credentials are not allowed (SSRF blocked)");
  }
  if (candidate.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  return candidate;
}

/**
 * Parses a JSON document without ever creating a polluted prototype.
 *
 * `__proto__` members are dropped, and `constructor` / `prototype` members are
 * only kept when they are primitives or arrays (never nested objects).
 */
export function safeJsonParse(text: string): unknown {
  if (text.length > MAX_PAYLOAD_LENGTH) {
    throw new RangeError(`JSON payload must be at most ${MAX_PAYLOAD_LENGTH} characters`);
  }
  const parsed: unknown = JSON.parse(text);
  return sanitizeValue(parsed);
}

/** Recursively copies a parsed value, dropping prototype-polluting members. */
export function sanitizeValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeValue(entry));
  }
  if (value !== null && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const clean: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(source)) {
      if (key === "__proto__") {
        continue;
      }
      const entry = source[key];
      if (POLLUTION_KEYS.has(key) && entry !== null && typeof entry === "object") {
        continue;
      }
      clean[key] = sanitizeValue(entry);
    }
    return { ...clean };
  }
  return value;
}

/**
 * Walks a value with hard depth and node budgets.
 *
 * Iterative (no recursion), so a deeply nested payload cannot blow the stack,
 * and each container is visited once, so cyclic input terminates.
 */
export function inspectValue(value: unknown): Inspection {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  const seen = new Set<object>();
  let visited = 0;
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      break;
    }
    visited += 1;
    if (visited > MAX_TRAVERSAL_NODES) {
      return { ok: false, reason: "too-large" };
    }
    if (item.depth > MAX_NESTING_DEPTH) {
      return { ok: false, reason: "too-deep" };
    }
    const node = item.node;
    if (node === null || typeof node !== "object") {
      if (typeof node === "string" && node.length > MAX_PAYLOAD_LENGTH) {
        return { ok: false, reason: "too-large" };
      }
      continue;
    }
    if (seen.has(node)) {
      continue;
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push({ node: entry, depth: item.depth + 1 });
      }
      continue;
    }
    for (const key of Object.keys(node as Record<string, unknown>)) {
      if (POLLUTION_KEYS.has(key)) {
        return { ok: false, reason: "polluted-key" };
      }
      stack.push({ node: (node as Record<string, unknown>)[key], depth: item.depth + 1 });
    }
  }
  return { ok: true };
}

/** Throws a stable error when {@link inspectValue} rejects the payload. */
export function assertSafePayload(value: unknown): void {
  const result = inspectValue(value);
  if (result.ok) {
    return;
  }
  if (result.reason === "too-deep") {
    throw new RangeError(`Payload nesting must be at most ${MAX_NESTING_DEPTH} levels`);
  }
  if (result.reason === "too-large") {
    throw new RangeError(`Payload must contain at most ${MAX_TRAVERSAL_NODES} values`);
  }
  throw new TypeError("Payload must not contain prototype-polluting keys");
}

/** Returns true when a key would pollute an object prototype. */
export function isUnsafeKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

const SECRET_KEY_PATTERN = /token|secret|password|passwd|credential|authorization|signature|key|session/i;
const SECRET_VALUE_PATTERNS: readonly RegExp[] = [
  /(AWS4-HMAC-SHA256\s+Credential=)[^,\s]+/gi,
  /(Signature=)[0-9a-f]+/gi,
  /(X-Amz-Security-Token[=:]\s*)[^\s&,;"']+/gi,
  /(X-Amz-Signature[=:]\s*)[^\s&,;"']+/gi,
  /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /(Basic\s+)[A-Za-z0-9+/=]+/gi,
  /(eyJ[A-Za-z0-9_-]{4,})\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g,
  /(AKIA[0-9A-Z]{12})[0-9A-Z]{4}/g,
  /(FQoGZXIvYXdz)[A-Za-z0-9+/=]+/g,
];

/**
 * Removes credentials from a message before it reaches a log or an error.
 *
 * Structural secrets (SigV4 signatures, session tokens, bearer/basic
 * credentials, JWT bodies, access key ids) are masked, and the value of any
 * `key=value` / `"key": "value"` pair whose name looks secret is masked too.
 */
export function redactSecrets(input: string): string {
  let text = input;
  for (const pattern of SECRET_VALUE_PATTERNS) {
    text = text.replace(pattern, (_match, prefix: string) => `${prefix}[REDACTED]`);
  }
  text = text.replace(
    /(["']?)([A-Za-z0-9_.-]+)\1\s*[:=]\s*(["'])([^"']*)\3/g,
    (match, quote: string, key: string) =>
      SECRET_KEY_PATTERN.test(key) ? `${quote}${key}${quote}: "[REDACTED]"` : match
  );
  return text;
}
