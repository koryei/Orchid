/**
 * Hostile-input guards shared by the SDK and the MCP server.
 *
 * Every guard either neutralises the payload (sanitising) or refuses it by
 * throwing. Refusals never echo a credential back to the caller.
 */

/** Path parameter value accepted by the SDK. */
export type PathValue = string | number | boolean;

/** Query-string parameter value accepted by the SDK. */
export type QueryValue = string | number | boolean | null | undefined;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set(["http:", "https:"]);
const MAX_DEPTH = 8;
const MAX_HEADER_VALUE = 2048;
const PATH_SEGMENT = /^[A-Za-z0-9._(@)$'+*~-]+$/;
const BEARER = /(bearer\s+)[^\s"',;]+/gi;
const JWT = /\beyJ[A-Za-z0-9_-]{2,}\.[A-Za-z0-9_-]{2,}\.[A-Za-z0-9_-]{2,}\b/g;

/** Return true when the string carries a CR/LF (or other header-splitting control). */
export function hasControlCharacters(value: string): boolean {
  return /[\r\n\0]/.test(value);
}

/** Reject a header value that could split the header block or smuggle a second header. */
export function sanitizeHeaderValue(value: string): string {
  if (hasControlCharacters(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_HEADER_VALUE) {
    throw new Error("Header value too long");
  }
  return value;
}

/** Reject a header name that is not a RFC 7230 token. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Prove that a URL stays on the origin we started from.
 * Blocks userinfo tricks (`https://trusted@evil`), protocol downgrades and
 * absolute overrides smuggled into a path parameter.
 */
export function assertSameOrigin(candidate: URL, expected: URL): void {
  if (!ALLOWED_PROTOCOLS.has(candidate.protocol)) {
    throw new Error(`Unsupported protocol: ${candidate.protocol}`);
  }
  if (candidate.username !== "" || candidate.password !== "") {
    throw new Error("URL userinfo is not allowed (SSRF blocked)");
  }
  if (candidate.protocol !== expected.protocol || candidate.host !== expected.host) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
}

/**
 * Validate and percent-encode one path parameter.
 * Refuses dot segments, encoded dot segments, slashes (raw or percent-encoded)
 * and backslashes so a parameter can never escape its segment.
 */
export function sanitizePathParam(value: PathValue): string {
  if (typeof value === "number" && !Number.isFinite(value)) {
    throw new Error("Unsafe path parameter: non-finite number");
  }
  const raw = String(value);
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    throw new Error("Unsafe path parameter: malformed percent-encoding");
  }
  const lowered = decoded.toLowerCase();
  if (
    raw.includes("..") ||
    decoded.includes("..") ||
    raw.includes("/") ||
    decoded.includes("/") ||
    raw.includes("\\") ||
    decoded.includes("\\") ||
    lowered.includes("\0") ||
    lowered.includes("\r") ||
    lowered.includes("\n")
  ) {
    throw new Error(`Unsafe path parameter: ${raw.slice(0, 64)}`);
  }
  if (!PATH_SEGMENT.test(decoded)) {
    throw new Error("Unsafe path parameter: illegal characters");
  }
  return encodeURIComponent(decoded);
}

/**
 * Recursively copy a plain value, dropping `__proto__`, `constructor` and
 * `prototype` keys so a hostile body can never reach an object's prototype.
 */
export function sanitizeJson<T>(value: T, depth = 0): T {
  if (depth > MAX_DEPTH) {
    throw new Error("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    return value.map((entry) => sanitizeJson(entry, depth + 1)) as unknown as T;
  }
  if (value !== null && typeof value === "object") {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, entry] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = sanitizeJson(entry, depth + 1);
    }
    return out as unknown as T;
  }
  return value;
}

/** True when a value (deeply) contains a prototype-polluting key. */
export function hasForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH || value === null || typeof value !== "object") {
    return false;
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key)) {
      return true;
    }
    if (hasForbiddenKey((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

/** Remove every credential-looking fragment from text that may reach a log or an error. */
export function redactSecrets(text: string): string {
  return text.replace(BEARER, "$1[REDACTED]").replace(JWT, "[REDACTED]");
}

/** Build a redacted error message: never leaks the token, never leaks header content. */
export function safeErrorText(error: unknown): string {
  if (error instanceof Error) {
    return redactSecrets(error.message);
  }
  return "Unknown error";
}
