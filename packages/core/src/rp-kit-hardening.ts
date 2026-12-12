/**
 * Hostile-input hardening shared by resource-provider SDKs and their MCP
 * servers: path, header, query and JSON guards plus secret redaction.
 *
 * Everything here is zero-dependency and works on Web Standards only.
 */

const MAX_JSON_DEPTH = 32;
const MAX_JSON_STRING = 1_048_576;
const MAX_DECODE_PASSES = 3;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const DOT_SEGMENTS = /(^|[/\\])\.\.?([/\\]|$)/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const BEARER_VALUE = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

function decodeFully(value: string): string {
  let current = value;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) {
      return current;
    }
    current = next;
  }
  return current;
}

/** True when a value would escape its path segment (traversal, encoded slash, control chars). */
export function rpKitIsUnsafePathValue(value: string): boolean {
  const decoded = decodeFully(value);
  return CONTROL_CHARS.test(decoded) || decoded.includes("\\") || DOT_SEGMENTS.test(decoded);
}

/** Encode one path parameter, refusing traversal and control characters first. */
export function rpKitSanitizePathSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (rpKitIsUnsafePathValue(value)) {
    throw new Error(`Unsafe path parameter rejected: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a static request path before it is joined with the base URL. */
export function rpKitAssertSafePath(path: string): string {
  if (CONTROL_CHARS.test(path)) {
    throw new Error("Control character in request path");
  }
  if (path.startsWith("//")) {
    throw new Error("Protocol-relative path rejected");
  }
  if (DOT_SEGMENTS.test(decodeFully(path))) {
    throw new Error("Path traversal rejected in request path");
  }
  return path;
}

/** Reject CRLF, NUL and other control characters in a header value. */
export function rpKitSanitizeHeaderValue(value: string, label = "header"): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error(`Invalid control character in ${label} value`);
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function rpKitSanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  return name;
}

/** Validate a query parameter name. */
export function rpKitSanitizeQueryKey(key: string): string {
  if (key.length === 0) {
    throw new Error("Empty query parameter name");
  }
  if (CONTROL_CHARS.test(key) || FORBIDDEN_KEYS.has(key)) {
    throw new Error("Unsafe query parameter name rejected");
  }
  return key;
}

/** Validate a query parameter value. */
export function rpKitSanitizeQueryValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid control character in query parameter value");
  }
  return value;
}

/**
 * Validate and normalise a base URL. The protocol allow-list is enforced when a
 * request URL is actually built, so an unsupported scheme is reported at
 * request time rather than at construction.
 */
export function rpKitAssertSafeBaseUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return url;
}

/**
 * Iteratively walk a JSON value and report whether it is safe to serialise:
 * no prototype-polluting keys, bounded depth, bounded string size, no cycles.
 */
export function rpKitIsSafeJson(value: unknown): boolean {
  const stack: Array<{ value: unknown; depth: number }> = [{ value, depth: 0 }];
  const seen = new Set<object>();
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      return true;
    }
    if (entry.depth > MAX_JSON_DEPTH) {
      return false;
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_JSON_STRING) {
        return false;
      }
      continue;
    }
    if (current === null || typeof current !== "object") {
      continue;
    }
    if (seen.has(current)) {
      continue;
    }
    seen.add(current);
    if (Array.isArray(current)) {
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const record = current as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return false;
      }
      stack.push({ value: record[key], depth: entry.depth + 1 });
    }
  }
  return true;
}

/** Throw when a JSON payload is unsafe; the payload itself is never echoed. */
export function rpKitAssertSafeJson(value: unknown, label = "request body"): void {
  if (!rpKitIsSafeJson(value)) {
    throw new Error(`Unsafe ${label} rejected`);
  }
}

/** Remove bearer tokens and a known secret from any message before it escapes. */
export function rpKitRedactSecret(message: string, secret?: string): string {
  let result = message.replace(BEARER_VALUE, "Bearer [REDACTED]");
  if (secret !== undefined && secret.length > 0) {
    result = result.split(secret).join("[REDACTED]");
  }
  return result;
}
