/**
 * Defence-in-depth helpers shared by the Azure Network Watcher SDK.
 *
 * Every helper rejects hostile input instead of silently repairing it, so a
 * caller can never smuggle an origin override, a traversal sequence, a
 * prototype-polluting key, a CRLF header break or an unbounded payload into a
 * request.
 */

/** Longest accepted value for a single path or query parameter. */
export const MAX_PARAM_LENGTH = 512;
/** Deepest accepted nesting for a JSON request body. */
export const MAX_BODY_DEPTH = 32;
/** Largest accepted serialised JSON request body, in characters. */
export const MAX_BODY_LENGTH = 1_000_000;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:\.\.|%2e|%2f|%5c|[\\/])/i;
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** True when `key` would mutate an object prototype if assigned. */
export function isPrototypeKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Validate and percent-encode one path parameter.
 *
 * Rejects empty values, oversized values, control characters, encoded or raw
 * slashes/backslashes and any `..` traversal sequence (before and after
 * percent-decoding).
 */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.length > MAX_PARAM_LENGTH) {
      throw new Error(`Path parameter too long: ${key}`);
    }
    if (CONTROL_CHARS.test(value)) {
      throw new Error(`Illegal control character in path parameter: ${key}`);
    }
    let decoded = value;
    try {
      decoded = decodeURIComponent(value);
    } catch {
      throw new Error(`Malformed percent-encoding in path parameter: ${key}`);
    }
    if (TRAVERSAL.test(value) || TRAVERSAL.test(decoded)) {
      throw new Error(`Illegal path traversal sequence in path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Parse an API root and refuse anything with embedded credentials, a query
 * string or a fragment (classic SSRF / origin-override smuggling tricks).
 * The scheme itself is re-checked per request by `OrchidClient.buildUrl`.
 */
export function assertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Credentials in URL are not allowed (SSRF blocked)");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new Error("Base URL must not contain a query or fragment");
  }
  return url;
}

/** Validate a request path: no control characters, no backslashes. */
export function assertSafePath(path: string): string {
  if (CONTROL_CHARS.test(path) || path.includes("\\")) {
    throw new Error("Illegal character in request path");
  }
  return path;
}

/** Sanitise query parameters, rejecting prototype keys and header breaks. */
export function sanitizeQuery(query: Record<string, unknown>): readonly (readonly [string, string])[] {
  const pairs: (readonly [string, string])[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (isPrototypeKey(key)) {
      throw new Error(`Forbidden query parameter: ${key}`);
    }
    const text = String(value);
    if (CONTROL_CHARS.test(key) || CONTROL_CHARS.test(text)) {
      throw new Error(`Illegal control character in query parameter: ${key}`);
    }
    if (text.length > MAX_PARAM_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    pairs.push([key, text]);
  }
  return pairs;
}

/** Validate a header name against the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Illegal header name");
  }
  return name;
}

/** Reject CRLF/NUL header values (header or response splitting). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function scrub(value: unknown, depth: number, seen: Set<object>): unknown {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body exceeds the maximum nesting depth");
  }
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (seen.has(value)) {
    throw new Error("Request body contains a cycle");
  }
  seen.add(value);
  try {
    if (Array.isArray(value)) {
      return value.map((item: unknown) => scrub(item, depth + 1, seen));
    }
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      if (isPrototypeKey(key)) {
        continue;
      }
      out[key] = scrub(entry, depth + 1, seen);
    }
    return out;
  } finally {
    seen.delete(value);
  }
}

/**
 * Serialise a request body with bounded depth, bounded size, cycle detection
 * and prototype-polluting keys stripped.
 */
export function serializeBody(body: unknown): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  const text = JSON.stringify(scrub(body, 0, new Set<object>()));
  if (typeof text !== "string") {
    throw new Error("Request body is not serialisable");
  }
  if (text.length > MAX_BODY_LENGTH) {
    throw new Error("Request body exceeds the maximum size");
  }
  return text;
}

/** Remove every known secret from a message before it reaches a caller. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
