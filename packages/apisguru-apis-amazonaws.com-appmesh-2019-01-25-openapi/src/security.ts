/**
 * Hostile-input hardening shared by the SDK client and the MCP server.
 *
 * Every helper either returns a neutralised value or throws a
 * {@link SecurityError}. No helper echoes the offending value back, so an
 * error message can never leak an authorization token.
 */
import { CONTROL_CHARS, hasUnsafeSegment } from "./path-param";

/** Raised when an input is refused because it is hostile. */
export class SecurityError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "SecurityError";
    this.code = code;
  }
}

/** Maximum number of keys or items accepted in one payload. */
export const MAX_PAYLOAD_ITEMS = 512;

/** Maximum nesting depth accepted in one payload. */
export const MAX_PAYLOAD_DEPTH = 32;

/** Maximum length accepted for one string in a payload. */
export const MAX_PAYLOAD_STRING = 65_536;

/** Marker substituted for credential values in diagnostics. */
export const REDACTED = "[REDACTED]";

/** HTTP token grammar (RFC 9110 section 5.6.2). */
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;

/** Header names that would let a caller change request framing. */
const FORBIDDEN_HEADERS = new Set([
  "host",
  "content-length",
  "transfer-encoding",
  "connection",
  "te",
  "trailer",
  "upgrade",
  "proxy-authorization",
  "proxy-authenticate",
  "expect",
]);

/** Keys that would let a payload reach an object prototype. */
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** True when `key` is a prototype-pollution vector. */
export function isPollutingKey(key: string): boolean {
  return POLLUTION_KEYS.has(key);
}

/**
 * Rejects a header name/value pair that could smuggle a second header line or
 * a second request, or that would re-frame the request.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new SecurityError("header-name", "Refusing to send a malformed header name");
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new SecurityError("header-forbidden", `Refusing to override the ${name} header`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("header-injection", `Refusing to send a control character in ${name}`);
  }
}

/**
 * Rejects a path parameter value that would escape its URL segment once the
 * server decodes it.
 */
export function assertSafePathParam(value: string): void {
  if (hasUnsafeSegment(value)) {
    throw new SecurityError("path-traversal", "Refusing an unsafe path parameter");
  }
}

/**
 * Rejects a pathname carrying an encoded separator, a relative segment or a
 * control character, all of which can escape the intended endpoint.
 */
export function assertSafePath(pathname: string): void {
  if (/%2e|%2f|%5c/i.test(pathname)) {
    throw new SecurityError("path-encoded-separator", "Refusing a path with encoded separators");
  }
  if (CONTROL_CHARS.test(pathname)) {
    throw new SecurityError("path-control-char", "Refusing a path with control characters");
  }
  for (const segment of pathname.split(/[/\\]/)) {
    if (segment === "." || segment === "..") {
      throw new SecurityError("path-traversal", "Refusing a relative path segment");
    }
  }
}

/**
 * Resolves `path` against `baseUrl`, pinning the request to the base origin.
 *
 * @throws SecurityError when the base URL carries credentials or the path
 *   would resolve to another origin.
 */
export function resolvePath(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.username !== "" || base.password !== "") {
    throw new SecurityError("origin-override", "Refusing a base URL with embedded credentials");
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new SecurityError("foreign-origin", "Refusing to send a request to a foreign origin");
  }
  const cut = relative.search(/[?#]/);
  const pathname = cut < 0 ? relative : relative.slice(0, cut);
  assertSafePath(pathname);
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new SecurityError("foreign-origin", "Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Escapes `#` so a path segment cannot start a URL fragment. */
export function escapeFragment(value: string): string {
  return value.replace(/#/g, "%23");
}

/** Returns `text` with credential-looking substrings replaced. */
export function redactSecrets(text: string): string {
  return text
    .replace(/\b(Bearer|Basic|AWS4-HMAC-SHA256)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${REDACTED}`)
    .replace(/((?:token|secret|password|signature|credential)[^=&\s]*=)[^&\s]+/gi, `$1${REDACTED}`)
    .replace(CONTROL_CHARS, "");
}

/**
 * Deep-copies `value` onto null-prototype containers, dropping `__proto__`,
 * `constructor` and `prototype` keys, and refusing oversized input.
 *
 * @throws SecurityError when the value exceeds the depth, size or item budget.
 */
export function sanitizePayload(value: unknown, depth = 0): unknown {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new SecurityError("payload-depth", "Refusing a payload nested too deeply");
  }
  if (typeof value === "string") {
    if (value.length > MAX_PAYLOAD_STRING) {
      throw new SecurityError("payload-size", "Refusing an oversized string in the payload");
    }
    return value;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_PAYLOAD_ITEMS) {
      throw new SecurityError("payload-size", "Refusing an oversized array in the payload");
    }
    return value.map((item) => sanitizePayload(item, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > MAX_PAYLOAD_ITEMS) {
      throw new SecurityError("payload-size", "Refusing an oversized object in the payload");
    }
    const clean: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
    for (const [key, item] of entries) {
      if (isPollutingKey(key)) {
        continue;
      }
      clean[key] = sanitizePayload(item, depth + 1);
    }
    return clean;
  }
  return value;
}

/** Serialises a payload after sanitising it, so hostile keys never reach the wire. */
export function serializePayload(value: unknown): string {
  return JSON.stringify(sanitizePayload(value));
}

/** Escapes the characters a regular expression treats specially. */
export function escapeRegExp(literal: string): string {
  return literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Builds a bounded name pattern: the escaped prefix followed by at most 255
 * characters that are neither controls nor separators.
 *
 * The quantifier is bounded and the class is a single negative set, so
 * matching is linear and cannot backtrack exponentially (no ReDoS).
 */
export function boundedNamePattern(prefix: string): RegExp {
  return new RegExp(`^${escapeRegExp(prefix)}[^\\u0000-\\u001f/\\\\?#%]{1,255}$`);
}

/**
 * Coalesces concurrent credential refreshes: while one refresh for `key` is in
 * flight every other caller awaits the same promise, so a burst of 401s mints
 * exactly one token instead of racing to mint several.
 *
 * A failed refresh is reported with every credential-looking substring
 * redacted, and the slot is released so the next caller can retry.
 */
export class TokenGate {
  private readonly inflight = new Map<string, Promise<string>>();

  /** Runs `loader` once per concurrent burst and resolves every caller with its result. */
  run(key: string, loader: () => Promise<string>): Promise<string> {
    const existing = this.inflight.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const pending = loader()
      .catch((error: unknown) => {
        const detail = error instanceof Error ? error.message : String(error);
        throw new SecurityError("token-refresh", redactSecrets(`Credential refresh failed: ${detail}`));
      })
      .finally(() => {
        this.inflight.delete(key);
      });
    this.inflight.set(key, pending);
    return pending;
  }
}
