/**
 * Hostile-input guards shared by the transport, the MCP tool layer and the
 * OAuth token cache.
 *
 * Every guard is cheap (no backtracking regular expressions, no recursion) so
 * it can run on every request without measurable cost:
 *
 * - {@link assertSafePathValue} refuses path traversal in any encoding.
 * - {@link assertSafeOriginPath} refuses origin overrides (SSRF).
 * - {@link safeRecord} drops prototype-pollution keys.
 * - {@link assertSafeHeader} refuses CRLF / header injection.
 * - {@link assertShallow} bounds payload nesting (denial of service).
 * - {@link redactSecrets} strips credentials from error messages and logs.
 */

/** Object keys that can mutate a prototype when copied blindly. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a JSON payload. */
export const MAX_JSON_DEPTH = 24;

/** Maximum length of a free-form string field. */
export const MAX_STRING_LENGTH = 4096;

/** Placeholder substituted for anything that looks like a credential. */
export const REDACTED = "[REDACTED]";

/** Error raised when hostile input is refused. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** True when a key is a prototype-pollution vector. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/** Copies an object into a null-prototype record, dropping hostile keys. */
export function safeRecord<T>(source: Record<string, T> | undefined): Record<string, T> {
  const out: Record<string, T> = Object.create(null) as Record<string, T>;
  for (const [key, value] of Object.entries(source ?? {})) {
    if (FORBIDDEN_KEYS.has(key)) {
      continue;
    }
    out[key] = value;
  }
  return out;
}

/** Header names are RFC 7230 tokens and values carry no control characters. */
export function assertSafeHeader(name: string, value: string): void {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new UnsafeInputError(`Unsafe header name: ${name.slice(0, 64)}`);
  }
  if (/[\r\n\u0000-\u0008\u000a-\u001f\u007f]/.test(value)) {
    throw new UnsafeInputError(`Unsafe header value for ${name}`);
  }
}

/**
 * Refuses a path parameter that resolves to a traversal segment.
 *
 * The value is decoded up to three times so `..`, `%2e%2e`, `%252e%252e` and
 * mixed slash variants are all recognised, while a plain value that merely
 * contains a slash (an ARN, for example) is still accepted.
 */
export function assertSafePathValue(value: string): void {
  let decoded = value;
  for (let round = 0; round < 3; round += 1) {
    let next = decoded;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      break;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("\0") || decoded.includes("\\")) {
    throw new UnsafeInputError(`Unsafe path segment: ${value.slice(0, 64)}`);
  }
  for (const segment of decoded.split("/")) {
    if (/^\.+$/.test(segment)) {
      throw new UnsafeInputError(`Unsafe path segment: ${value.slice(0, 64)}`);
    }
  }
}

/** Refuses a resolved pathname that is not a single absolute path on the origin. */
export function assertSafeOriginPath(pathname: string): void {
  if (!pathname.startsWith("/") || pathname.startsWith("//") || pathname.startsWith("/\\")) {
    throw new UnsafeInputError(`Foreign origin: ${pathname.slice(0, 64)}`);
  }
  if (pathname.includes("\\") || pathname.includes("\0") || /^\/[^/]*@/.test(pathname)) {
    throw new UnsafeInputError(`Foreign origin: ${pathname.slice(0, 64)}`);
  }
}

/** Refuses a base URL that is not a plain http(s) origin. */
export function assertSafeBaseUrl(baseUrl: string): void {
  if (!/^https?:\/\/[^\s\\@]+$/i.test(baseUrl) || baseUrl.includes("\0")) {
    throw new UnsafeInputError(`Unsafe base URL: ${baseUrl.slice(0, 64)}`);
  }
}

/** Bounds the nesting depth of a JSON value without recursing. */
export function assertShallow(value: unknown, maxDepth: number = MAX_JSON_DEPTH): void {
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (entry.depth >= maxDepth) {
      throw new UnsafeInputError(`Payload nesting exceeds ${maxDepth} levels`);
    }
    for (const child of Object.values(node as Record<string, unknown>)) {
      stack.push({ node: child, depth: entry.depth + 1 });
    }
  }
}

/** Credential shapes stripped from any message that may reach a log. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /\b(?:Bearer|Basic|Digest|AWS4-HMAC-SHA256)\s+[A-Za-z0-9._~+/=-]{4,}/gi,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]{5,}\.[A-Za-z0-9_-]+/g,
  /\b(?:xox[baprs]-|ghp_|sk-live-)[A-Za-z0-9-]{6,}/gi,
];

/** Replaces every known secret and credential-shaped token with {@link REDACTED}. */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret.length >= 4) {
      out = out.split(secret).join(REDACTED);
    }
  }
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, REDACTED);
  }
  return out;
}
