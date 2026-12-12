/**
 * Defensive helpers shared by the SDK client, the MCP server and the OAuth
 * fetch wrapper: SSRF-safe base URLs, path/query sanitising, prototype
 * pollution and denial-of-service guards, header validation and redaction.
 *
 * Every check is linear in the size of its input (no backtracking regexes), so
 * hostile payloads cannot stall the process.
 */

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const LOOPBACK_V4 = /^127(?:\.\d{1,3}){3}$/;
const BEARER = /Bearer\s+[A-Za-z0-9._~+/=-]+/g;

const MAX_PATH_PARAM_LENGTH = 256;
const MAX_PATH_LENGTH = 2048;
const MAX_QUERY_LENGTH = 2048;
const MAX_DEPTH = 8;
const MAX_NODES = 5000;
const MAX_STRING_LENGTH = 8192;

function isLoopback(host: string): boolean {
  return (
    host === "localhost" ||
    host === "[::1]" ||
    host === "::1" ||
    host.endsWith(".localhost") ||
    LOOPBACK_V4.test(host)
  );
}

function assertNoCredentials(url: URL): void {
  if (url.username !== "" || url.password !== "") {
    throw new Error("Credentials are not allowed in the base URL");
  }
  if (url.protocol === "http:" && !isLoopback(url.hostname)) {
    throw new Error("Plain HTTP is only allowed for loopback hosts");
  }
}

/** Validate a configured API root at construction time (no network is used). */
export function baseUrlGuard(raw: string): void {
  assertNoCredentials(new URL(raw));
}

/**
 * Validate a configured API root: only http(s), never embedded credentials,
 * and plain HTTP only towards a loopback host (local mock servers).
 */
export function baseUrlOrigin(raw: string): URL {
  const url = new URL(raw);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  assertNoCredentials(url);
  return url;
}

/** Reject endpoint templates that could escape their origin. */
export function assertSafePath(path: string): string {
  if (!path.startsWith("/")) {
    throw new Error("Endpoint path must start with '/'");
  }
  if (path.length > MAX_PATH_LENGTH) {
    throw new Error("Endpoint path too long");
  }
  if (CONTROL_CHARS.test(path) || path.includes("\\")) {
    throw new Error("Invalid character in endpoint path");
  }
  if (path.includes("..") || path.includes("//")) {
    throw new Error("Path traversal in endpoint path");
  }
  return path;
}

function decodeRepeatedly(value: string): string {
  let current = value;
  for (let pass = 0; pass < 2; pass += 1) {
    try {
      const next = decodeURIComponent(current);
      if (next === current) {
        return current;
      }
      current = next;
    } catch {
      return current;
    }
  }
  return current;
}

/**
 * Validate and percent-encode one path parameter. Slashes (raw or encoded),
 * dot segments, control characters and oversized values are refused so a
 * caller can never rewrite the path or the origin of a request.
 */
export function encodeSegment(value: unknown, key: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required path parameter: ${key}`);
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Control character in path parameter: ${key}`);
  }
  const decoded = decodeRepeatedly(value);
  if (value.includes("/") || value.includes("\\") || decoded.includes("/") || decoded.includes("\\")) {
    throw new Error(`Path separator in path parameter: ${key}`);
  }
  if (decoded.includes("..")) {
    throw new Error(`Path traversal in path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

/** Validate a header name and refuse CRLF (header injection) in its value. */
export function headerToken(name: string, value: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (CRLF.test(value) || value.includes("\u0000")) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Validate a bearer token before it is placed in a header. */
export function bearerToken(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error("Missing bearer token");
  }
  if (CRLF.test(value) || value.includes("\u0000")) {
    throw new Error("Invalid CRLF sequence in bearer token");
  }
  return value;
}

/** Validate and stringify one query parameter value. */
export function queryText(value: unknown, key: string): string {
  const text = typeof value === "string" ? value : String(value);
  if (text.length > MAX_QUERY_LENGTH) {
    throw new Error(`Query parameter too long: ${key}`);
  }
  if (CONTROL_CHARS.test(text)) {
    throw new Error(`Control character in query parameter: ${key}`);
  }
  return text;
}

/**
 * Walk a request payload once, refusing prototype-polluting keys, cycles,
 * excessive depth, oversized arrays and oversized strings.
 */
export function assertSafeValue(value: unknown, label: string): void {
  const stack = new Set<object>();
  let nodes = 0;

  const walk = (node: unknown, depth: number): void => {
    nodes += 1;
    if (nodes > MAX_NODES) {
      throw new Error(`Payload too large: ${label}`);
    }
    if (depth > MAX_DEPTH) {
      throw new Error(`Payload nested too deeply: ${label}`);
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_LENGTH) {
        throw new Error(`String too long in ${label}`);
      }
      return;
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (stack.has(node)) {
      throw new Error(`Cyclic payload: ${label}`);
    }
    stack.add(node);
    if (Array.isArray(node)) {
      if (node.length > MAX_NODES) {
        throw new Error(`Array too long in ${label}`);
      }
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (DANGEROUS_KEYS.has(key)) {
          throw new Error(`Unsafe key "${key}" in ${label}`);
        }
        walk(record[key], depth + 1);
      }
    }
    stack.delete(node);
  };

  walk(value, 0);
}

/** Message of an unknown thrown value, without ever stringifying objects. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === "string") {
    return error;
  }
  return "Unknown error";
}

/** Remove bearer tokens and known secrets from anything that may be logged. */
export function redactSecrets(text: string, extra: readonly string[] = []): string {
  let out = text.replace(BEARER, "Bearer [REDACTED]");
  for (const secret of extra) {
    if (secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out;
}
