/**
 * Hardening helpers shared by the zero-dependency SDK client and the MCP server.
 *
 * They neutralise hostile input before it can reach `fetch`:
 * SSRF host overrides, path traversal, prototype pollution, CRLF header
 * injection, oversized / deeply nested payloads and secret leakage in errors.
 */

export const MAX_PATH_SEGMENT_LENGTH = 512;
export const MAX_QUERY_VALUE_LENGTH = 2048;
export const MAX_BODY_BYTES = 1_000_000;
export const MAX_PAYLOAD_DEPTH = 24;
export const MAX_PAYLOAD_NODES = 5000;
export const MAX_PAYLOAD_STRING = 4096;

export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const PATH_FORBIDDEN = /[/\\?#\u0000-\u001f\u007f]/;
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const QUERY_NAME = /^[A-Za-z0-9_.\-[\]]+$/;

function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[/, "").replace(/\]$/, "");
  if (host === "localhost" || host === "::1" || host === "0.0.0.0") return true;
  if (host.endsWith(".localhost") || host.endsWith(".internal")) return true;
  return (
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  );
}

/** Rejects credential-embedded and loopback/private base URLs (SSRF). */
export function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username !== "" || url.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  if (isPrivateHost(url.hostname)) {
    throw new Error("Base URL must not target a private or loopback host");
  }
  return url;
}

/** Percent-encodes one path segment, refusing traversal and control characters. */
export function encodePathSegment(value: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (trimmed.length > MAX_PATH_SEGMENT_LENGTH) {
    throw new Error("Path parameter is too long");
  }
  if (PATH_FORBIDDEN.test(trimmed)) {
    throw new Error("Path parameter contains forbidden characters");
  }
  let decoded = trimmed;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    throw new Error("Path parameter contains malformed percent encoding");
  }
  if (PATH_FORBIDDEN.test(decoded)) {
    throw new Error("Path parameter contains forbidden characters");
  }
  if (decoded === "." || decoded === ".." || decoded.split(/[/\\]/).includes("..")) {
    throw new Error("Path parameter must not traverse directories");
  }
  return encodeURIComponent(trimmed);
}

/** Validates a query parameter name and value. */
export function sanitizeQueryEntry(key: string, value: string): readonly [string, string] {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error("Query parameter name is not allowed");
  }
  if (!QUERY_NAME.test(key)) {
    throw new Error("Query parameter name contains forbidden characters");
  }
  if (value.length > MAX_QUERY_VALUE_LENGTH) {
    throw new Error("Query parameter value is too long");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Query parameter value contains control characters");
  }
  return [key, value];
}

/** Validates a header name and value, blocking CRLF injection. */
export function sanitizeHeader(name: string, value: string): readonly [string, string] {
  if (!HEADER_NAME.test(name)) {
    throw new Error("Invalid header name");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return [name, value];
}

/** Walks a payload refusing prototype keys, excessive depth, size and node count. */
export function assertSafePayload(value: unknown): void {
  let nodes = 0;
  const walk = (current: unknown, depth: number): void => {
    if (depth > MAX_PAYLOAD_DEPTH) {
      throw new Error("Payload exceeds the maximum nesting depth");
    }
    nodes += 1;
    if (nodes > MAX_PAYLOAD_NODES) {
      throw new Error("Payload exceeds the maximum node count");
    }
    if (typeof current === "string") {
      if (current.length > MAX_PAYLOAD_STRING) {
        throw new Error("Payload contains an oversized string");
      }
      return;
    }
    if (Array.isArray(current)) {
      for (const item of current) walk(item, depth + 1);
      return;
    }
    if (current !== null && typeof current === "object") {
      const record = current as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error("Payload contains a forbidden key");
        }
        walk(record[key], depth + 1);
      }
    }
  };
  walk(value, 0);
}

/** Serialises a JSON body after the payload guard, refusing forbidden keys. */
export function serializeBody(body: unknown): string {
  assertSafePayload(body);
  const payload = JSON.stringify(body, (key, current) => {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error("Body contains a forbidden key");
    }
    return current;
  });
  if (typeof payload !== "string") {
    throw new Error("Body is not serialisable");
  }
  if (payload.length > MAX_BODY_BYTES) {
    throw new Error("Body is too large");
  }
  return payload;
}

/** Removes known secrets from a message before it can be logged or surfaced. */
export function redactSecrets(message: string, secrets: readonly string[]): string {
  let result = message;
  for (const secret of secrets) {
    if (secret.length < 4) continue;
    result = result.split(secret).join("[redacted]");
  }
  return result;
}
