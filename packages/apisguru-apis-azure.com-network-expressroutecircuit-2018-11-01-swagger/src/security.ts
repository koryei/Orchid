/**
 * Hardened input handling shared by the SDK client and the MCP server.
 *
 * Every exported helper either returns a neutralised value or throws a
 * generic error that never contains attacker-controlled content (and never a
 * credential). All regular expressions here are linear-time: no nested
 * quantifiers over overlapping character classes.
 */

/** Maximum length of a single path parameter, in characters. */
export const MAX_PATH_PARAM_LENGTH = 256;

/** Maximum length of a single header value, in characters. */
export const MAX_HEADER_VALUE_LENGTH = 4096;

/** Maximum length of a single query parameter value, in characters. */
export const MAX_QUERY_VALUE_LENGTH = 2048;

/** Maximum nesting depth accepted for a JSON request body. */
export const MAX_BODY_DEPTH = 12;

/** Maximum number of values accepted in a JSON request body. */
export const MAX_BODY_NODES = 20_000;

/** Maximum number of keys accepted in a single JSON object. */
export const MAX_BODY_KEYS = 512;

/** Maximum length of a single string inside a JSON request body. */
export const MAX_BODY_STRING_LENGTH = 65_536;

/** Limits applied by {@link assertSafeJson}. */
export interface JsonLimits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxKeys?: number;
  readonly maxStringLength?: number;
}

const CONTROL_CHAR = /[\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
const HEADER_VALUE = /^[\u0020-\u007e\t]*$/;
const QUERY_KEY = /^[A-Za-z0-9_.-]+$/;
const DANGEROUS_SEGMENT = /\.\.[/\\]|\.\.$|[\/\\]|%2e|%2f|%5c|%00/i;
const FORBIDDEN_KEY = /^(?:__proto__|prototype|constructor)$/;

/**
 * True for keys that can mutate an object prototype when merged or assigned.
 *
 * @param key - property name taken from untrusted input
 */
export function isPrototypeKey(key: string): boolean {
  return FORBIDDEN_KEY.test(key);
}

function decodeOnce(value: string): string | null {
  if (!value.includes("%")) {
    return value;
  }
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

/**
 * Validate a path parameter and return its percent-encoded form.
 *
 * Rejects path traversal in raw, encoded and double-encoded form, encoded
 * slashes and backslashes, NUL and every other control character.
 *
 * @param value - untrusted path segment
 */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error(`Path parameter exceeds ${MAX_PATH_PARAM_LENGTH} characters`);
  }
  if (CONTROL_CHAR.test(raw) || DANGEROUS_SEGMENT.test(raw)) {
    throw new Error("Unsafe path parameter");
  }
  let decoded = decodeOnce(raw);
  if (decoded === null) {
    throw new Error("Malformed percent-encoding in path parameter");
  }
  for (let pass = 0; pass < 2; pass += 1) {
    if (decoded === raw) {
      break;
    }
    if (CONTROL_CHAR.test(decoded) || DANGEROUS_SEGMENT.test(decoded)) {
      throw new Error("Unsafe path parameter");
    }
    const next = decodeOnce(decoded);
    if (next === null) {
      throw new Error("Malformed percent-encoding in path parameter");
    }
    decoded = next;
  }
  return encodeURIComponent(raw);
}

/**
 * Validate a header name.
 *
 * @param name - untrusted header name
 */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/**
 * Validate a header value against CRLF and control-character injection.
 *
 * @param value - untrusted header value
 */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  if (!HEADER_VALUE.test(value)) {
    throw new Error("Invalid control character in header value");
  }
  if (value.length > MAX_HEADER_VALUE_LENGTH) {
    throw new Error(`Header value exceeds ${MAX_HEADER_VALUE_LENGTH} characters`);
  }
  return value;
}

/**
 * Validate a query parameter name, rejecting prototype-polluting keys.
 *
 * @param key - untrusted query parameter name
 */
export function sanitizeQueryKey(key: string): string {
  if (!QUERY_KEY.test(key) || isPrototypeKey(key)) {
    throw new Error("Unsafe query parameter name");
  }
  return key;
}

/**
 * Validate a query parameter value against CRLF injection and oversize input.
 *
 * @param value - untrusted query parameter value
 */
export function sanitizeQueryValue(value: string): string {
  if (CONTROL_CHAR.test(value)) {
    throw new Error("Unsafe query parameter value");
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error(`Query parameter value exceeds ${MAX_QUERY_VALUE_LENGTH} characters`);
  }
  return value;
}

/**
 * Walk a JSON body iteratively and reject prototype-polluting keys, excessive
 * nesting, excessive breadth, oversized strings and cyclic structures.
 *
 * @param value - untrusted request body
 * @param limits - optional tightened limits
 */
export function assertSafeJson(value: unknown, limits: JsonLimits = {}): void {
  const maxDepth = limits.maxDepth ?? MAX_BODY_DEPTH;
  const maxNodes = limits.maxNodes ?? MAX_BODY_NODES;
  const maxKeys = limits.maxKeys ?? MAX_BODY_KEYS;
  const maxStringLength = limits.maxStringLength ?? MAX_BODY_STRING_LENGTH;
  const seen = new Set<object>();
  const stack: { readonly value: unknown; readonly depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > maxNodes) {
      throw new Error("Payload exceeds maximum node count");
    }
    if (current.depth > maxDepth) {
      throw new Error("Payload exceeds maximum nesting depth");
    }
    const entry = current.value;
    if (typeof entry === "string") {
      if (entry.length > maxStringLength) {
        throw new Error("Payload contains an oversized string");
      }
      continue;
    }
    if (Array.isArray(entry)) {
      if (seen.has(entry)) {
        throw new Error("Payload contains a cyclic reference");
      }
      seen.add(entry);
      for (const item of entry) {
        stack.push({ value: item, depth: current.depth + 1 });
      }
      continue;
    }
    if (entry !== null && typeof entry === "object") {
      if (seen.has(entry)) {
        throw new Error("Payload contains a cyclic reference");
      }
      seen.add(entry);
      const record = entry as Record<string, unknown>;
      const keys = Object.keys(record);
      if (keys.length > maxKeys) {
        throw new Error("Object exceeds maximum key count");
      }
      for (const key of keys) {
        if (isPrototypeKey(key)) {
          throw new Error("Prototype-polluting key rejected");
        }
        stack.push({ value: record[key], depth: current.depth + 1 });
      }
    }
  }
}

/**
 * Reject credentials, query strings, fragments and traversal inside a base URL.
 *
 * @param base - parsed API root
 */
export function assertSafeBaseUrl(base: URL): void {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username.length > 0 || base.password.length > 0) {
    throw new Error("Base URL must not embed credentials");
  }
  if (base.search.length > 0 || base.hash.length > 0) {
    throw new Error("Base URL must not contain a query string or fragment");
  }
  if (CONTROL_CHAR.test(base.href) || base.pathname.includes("\\") || base.pathname.includes("//")) {
    throw new Error("Base URL path is unsafe");
  }
  for (const segment of base.pathname.split("/")) {
    if (segment === ".." || segment === ".") {
      throw new Error("Base URL path contains traversal");
    }
  }
}

/**
 * Ensure a built URL cannot escape the configured origin (SSRF guard).
 *
 * @param url - candidate request URL
 * @param origin - expected origin of the API root
 */
export function assertSameOrigin(url: URL, origin: string): void {
  if (url.origin !== origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("URL must not embed credentials");
  }
  if (url.pathname.startsWith("//") || url.pathname.includes("\\") || CONTROL_CHAR.test(url.pathname)) {
    throw new Error("URL path override blocked (SSRF)");
  }
}

/**
 * Remove bearer credentials from text that may be surfaced to a caller.
 *
 * @param text - message that may contain a credential
 * @param secret - exact credential to strip
 */
export function redactSecrets(text: string, secret?: string): string {
  let out = text;
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join("[redacted]");
  }
  return out.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer [redacted]");
}

/**
 * Redact credentials from an error, preserving its type when possible.
 *
 * @param error - error thrown while performing a request
 * @param secret - exact credential to strip
 */
export function redactError(error: unknown, secret?: string): unknown {
  if (error instanceof Error) {
    const message = redactSecrets(error.message, secret);
    if (message !== error.message) {
      const replacement = new Error(message);
      replacement.name = error.name;
      return replacement;
    }
  }
  return error;
}
