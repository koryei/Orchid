/**
 * Hardening primitives shared by the SDK client and the MCP server:
 * header/path sanitisation, SSRF origin pinning, secret redaction and
 * bounded JSON validation.
 *
 * Zero runtime dependencies so it stays inside the zero-dependency SDK bundle.
 */

/** Maximum accepted nesting depth for JSON request bodies. */
export const MAX_JSON_DEPTH = 32;
/** Maximum accepted serialized request body size in bytes. */
export const MAX_BODY_BYTES = 1_048_576;

/** Error raised when untrusted input fails a hardening check. */
export class SecurityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n]/;
const DOT_SEGMENT = /(^|\/)\.\.?(\/|$)/;
const DANGEROUS_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

/** Reject CRLF and other control characters in an HTTP header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new SecurityError("HEADER_CRLF", "Invalid CRLF sequence in header value");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("HEADER_CONTROL", "Invalid control character in header value");
  }
  return value.trim();
}

function decodeOnce(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Validate and percent-encode a single OpenAPI path parameter.
 *
 * Rejects raw and percent-encoded dot-dot sequences, backslashes and control
 * characters so a parameter can never climb out of its path segment.
 */
export function sanitizePathSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new SecurityError("PATH_EMPTY", `Path parameter "${name}" must not be empty`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("PATH_CONTROL", `Path parameter "${name}" contains control characters`);
  }
  let probe = value;
  for (let pass = 0; pass < 2; pass += 1) {
    probe = decodeOnce(probe);
  }
  if (CONTROL_CHARS.test(probe) || probe.includes("..") || probe.includes("\\")) {
    throw new SecurityError(
      "PATH_TRAVERSAL",
      `Path parameter "${name}" contains a path traversal sequence`
    );
  }
  return encodeURIComponent(value);
}

/**
 * Build a URL for a known endpoint path, pinned to the configured origin.
 *
 * Blocks origin overrides, path injection (`//host`, `..` segments,
 * backslashes), protocol swaps and embedded credentials.
 */
export function assertSafeUrl(base: string, path: string): URL {
  const normalizedBase = base.endsWith("/") ? base.slice(0, -1) : base;
  const relative = path.startsWith("/") ? path : `/${path}`;
  let url: URL;
  let baseUrl: URL;
  try {
    url = new URL(`${normalizedBase}${relative}`);
    baseUrl = new URL(normalizedBase);
  } catch {
    throw new SecurityError("URL_INVALID", "Invalid request URL");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new SecurityError("URL_PROTOCOL", `Unsupported protocol: ${url.protocol}`);
  }
  if (
    relative.includes("\\") ||
    relative.includes("//") ||
    DOT_SEGMENT.test(relative) ||
    url.pathname.includes("//")
  ) {
    throw new SecurityError("URL_PATH", "Endpoint path contains an unsafe sequence");
  }
  if (url.origin !== baseUrl.origin) {
    throw new SecurityError("URL_ORIGIN", "URL origin mismatch (SSRF blocked)");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new SecurityError("URL_CREDENTIALS", "URL must not embed credentials");
  }
  if (baseUrl.username.length > 0 || baseUrl.password.length > 0) {
    throw new SecurityError("URL_CREDENTIALS", "Base URL must not embed credentials");
  }
  return url;
}

const SECRET_PATTERNS: readonly RegExp[] = [
  /(bearer\s+)[A-Za-z0-9._~+/=-]+/gi,
  /((?:access_token|refresh_token|id_token|client_secret|api[-_]?key|subscription[-_]?key|authorization|sig|code)=)[^&\s"']+/gi,
];

/** Strip bearer tokens and credential query values from a message. */
export function redactSecrets(message: string): string {
  let out = message;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "$1[REDACTED]");
  }
  return out;
}

/**
 * Validate an untrusted JSON-like value before serialization.
 *
 * Rejects prototype-polluting keys, circular references and payloads nested
 * deeper than {@link MAX_JSON_DEPTH}.
 */
export function assertSafeJson(value: unknown, maxDepth: number = MAX_JSON_DEPTH): void {
  const seen = new Set<object>();
  const walk = (node: unknown, depth: number): void => {
    if (depth > maxDepth) {
      throw new SecurityError("JSON_DEPTH", `JSON payload exceeds maximum depth of ${maxDepth}`);
    }
    if (node === null || typeof node !== "object") {
      return;
    }
    if (seen.has(node)) {
      throw new SecurityError("JSON_CYCLE", "JSON payload contains a circular reference");
    }
    seen.add(node);
    if (Array.isArray(node)) {
      for (const item of node) {
        walk(item, depth + 1);
      }
    } else {
      for (const [key, child] of Object.entries(node)) {
        if (DANGEROUS_KEYS.has(key)) {
          throw new SecurityError("JSON_POLLUTION", `JSON payload contains forbidden key "${key}"`);
        }
        walk(child, depth + 1);
      }
    }
    seen.delete(node);
  };
  walk(value, 0);
}

/** Reject serialized bodies larger than {@link MAX_BODY_BYTES}. */
export function assertSafeBodySize(body: string): void {
  if (body.length > MAX_BODY_BYTES) {
    throw new SecurityError("BODY_TOO_LARGE", `Request body exceeds ${MAX_BODY_BYTES} bytes`);
  }
}
