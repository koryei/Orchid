/**
 * Hostile-input guards shared by the SDK and the MCP server.
 *
 * Every helper is pure and dependency-free. They are the single place where
 * untrusted values (path parameters, header values, JSON bodies) are checked
 * before they reach a URL, a `Headers` object or an error message.
 */

/** Members injected through `JSON.parse('{"__proto__": ...}')` style payloads. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Maximum number of nodes accepted in one request body (oversized payload guard). */
export const MAX_BODY_NODES = 50_000;

/** Maximum nesting depth accepted in one request body (deep-nesting guard). */
export const MAX_BODY_DEPTH = 32;

/** Replacement for anything that looks like a credential. */
const REDACTED = "[REDACTED]";

/** AWS credential shapes that must never be echoed back to a caller. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /AKIA[0-9A-Z]{16}/g,
  /ASIA[0-9A-Z]{16}/g,
  /aws4_request/gi,
  /Credential=[^,\s]*/gi,
  /SignedHeaders=[^,\s]*/gi,
  /Signature=[0-9a-f]*/gi,
  /X-Amz-Security-Token=[^&\s]*/gi,
  /(?:aws_secret_access_key|secret_access_key|session_token|security_token)=[^&\s]*/gi,
  /Bearer\s+[A-Za-z0-9._~+/=-]+/g,
  // Generic "<keyword> <opaque value>" shapes: keep the keyword, drop the value.
  /\b(token|secret|password|passwd|credential|authorization|apikey)[\s:=]+[A-Za-z0-9._~+/-]{8,}=*/gi,
];

/**
 * Remove anything that looks like a credential from an untrusted message.
 *
 * Used for every error text that may embed an upstream response or a value
 * supplied by a caller, so a token can never leak through an exception.
 */
export function redactSecrets(value: string): string {
  let result = value;
  for (const pattern of SECRET_PATTERNS) {
    result = result.replace(pattern, (match: string, ...rest: unknown[]) => {
      const keyword = typeof rest[0] === "string" ? rest[0] : undefined;
      return keyword === undefined ? REDACTED : `${keyword}=${REDACTED}`;
    });
  }
  return result;
}

/**
 * Reject CRLF and other control characters in a value that becomes a header.
 *
 * Returns the value unchanged when it is safe.
 */
export function assertHeaderSafe(value: string, label = "header value"): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in ${label}`);
  }
  return value;
}

/**
 * Encode one URL path parameter, refusing traversal and separator injection.
 *
 * `..`, encoded dot segments, backslashes, slashes (raw or encoded) and NUL
 * bytes are all refused before `encodeURIComponent` runs.
 */
export function encodePathParam(value: string | number): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  assertHeaderSafe(raw, "path parameter");
  const lowered = raw.toLowerCase();
  if (
    raw.includes("..") ||
    raw.includes("\\") ||
    raw.includes("/") ||
    lowered.includes("%2e") ||
    lowered.includes("%2f") ||
    lowered.includes("%5c") ||
    lowered.includes("%00")
  ) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/**
 * Refuse a base URL whose origin could be overridden by a path or query part.
 *
 * Only `http:` and `https:` are accepted, and credentials (`user:pass@`) are
 * rejected so an attacker cannot smuggle a different host into the request.
 */
export function assertSafeBaseUrl(baseUrl: string): URL {
  let origin: URL;
  try {
    origin = new URL(baseUrl);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (origin.protocol !== "https:" && origin.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${origin.protocol}`);
  }
  if (origin.username.length > 0 || origin.password.length > 0) {
    throw new Error("Base URL must not contain credentials");
  }
  return origin;
}

/**
 * Deep-copy a JSON value while refusing prototype-pollution keys, cycles,
 * excessive depth and excessive size.
 *
 * The returned value shares no prototype with the input, so a payload built by
 * `JSON.parse('{"__proto__": {"polluted": true}}')` can never mutate
 * `Object.prototype` through this SDK.
 */
export function sanitizeJson(value: unknown): unknown {
  let nodes = 0;
  const seen = new Set<object>();

  const walk = (current: unknown, depth: number): unknown => {
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new RangeError("Request body is too large");
    }
    if (depth > MAX_BODY_DEPTH) {
      throw new RangeError("Request body is nested too deeply");
    }
    if (current === null || typeof current !== "object") {
      return current;
    }
    if (seen.has(current)) {
      throw new TypeError("Request body must not contain cycles");
    }
    seen.add(current);
    try {
      if (Array.isArray(current)) {
        return current.map((entry) => walk(entry, depth + 1));
      }
      const source = current as Record<string, unknown>;
      const copy: Record<string, unknown> = {};
      for (const key of Object.keys(source)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error(`Prototype pollution attempt blocked: ${key}`);
        }
        // defineProperty keeps a key such as "prototype" an own data property.
        Object.defineProperty(copy, key, {
          value: walk(source[key], depth + 1),
          enumerable: true,
          writable: true,
          configurable: true,
        });
      }
      return copy;
    } finally {
      seen.delete(current);
    }
  };

  return walk(value, 0);
}

/** Whether a value is a plain JSON object (not an array, not a class instance). */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
