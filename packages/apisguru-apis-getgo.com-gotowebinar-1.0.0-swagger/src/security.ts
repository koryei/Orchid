/**
 * Hardening helpers shared by the SDK client and the MCP server: header
 * sanitisation, token redaction, path/query validation and payload guards.
 */

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Error thrown when a request would be unsafe to send: path traversal,
 * origin override, header injection, unsafe payload or malformed base URL.
 */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** Query-string value accepted by the client. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters passed to the generated client methods. */
export type Params = Record<string, unknown>;

/** Maximum nesting accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 16;

/** Header values may not contain any control character (CR, LF, NUL, ...). */
export function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new SecurityError("Invalid CRLF sequence in header value");
  }
  if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
    throw new SecurityError("Invalid control character in header value");
  }
  return value;
}

/**
 * Blank out the configured access token (and its URL-encoded form) so that a
 * token can never leak through an error message or a serialized response.
 */
export function redact(text: string, token: string | undefined): string {
  if (!token || text.length === 0) {
    return text;
  }
  let out = text.split(token).join("[redacted]");
  try {
    const encoded = encodeURIComponent(token);
    if (encoded !== token) {
      out = out.split(encoded).join("[redacted]");
    }
  } catch {
    return out;
  }
  return out;
}

/** Redact a token from a parsed (or raw) response body. */
export function redactUnknown(value: unknown, token: string | undefined): unknown {
  if (!token) {
    return value;
  }
  if (typeof value === "string") {
    return redact(value, token);
  }
  try {
    const json = JSON.stringify(value);
    if (json === undefined) {
      return value;
    }
    return JSON.parse(redact(json, token)) as unknown;
  } catch {
    return value;
  }
}

/** Parse a response body, distinguishing malformed JSON from an empty body. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

const UNSAFE_PATH_SEGMENT = /\.\.|%2e|%2f|%5c|[\u0000-\u001f\u007f]/i;

/**
 * Encode one path parameter, rejecting traversal (`..`), encoded separators
 * (`%2e`, `%2f`, `%5c`) and control characters. Plain separators such as `/`
 * are still accepted because they are percent-encoded into a single segment.
 */
export function safePathValue(name: string, raw: string): string {
  if (UNSAFE_PATH_SEGMENT.test(raw)) {
    throw new SecurityError(`Invalid path parameter: ${name}`);
  }
  return encodeURIComponent(raw);
}

/** Fill `{name}` placeholders of a route template with encoded parameters. */
export function fillPath(template: string, params: Params): string {
  return template.replace(/\{(\w+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return safePathValue(name, String(value));
  });
}

/** Keys that would pollute an object prototype when merged into one. */
export function isPollutingKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

function assertSafeValue(value: unknown, depth: number, seen: Set<unknown>): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new SecurityError("Payload nested too deeply");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (seen.has(value)) {
    throw new SecurityError("Payload contains a circular reference");
  }
  seen.add(value);
  if (Array.isArray(value)) {
    for (const entry of value) {
      assertSafeValue(entry, depth + 1, seen);
    }
  } else {
    for (const key of Object.keys(value)) {
      if (isPollutingKey(key)) {
        throw new SecurityError(`Unsafe object key rejected: ${key}`);
      }
      assertSafeValue((value as Record<string, unknown>)[key], depth + 1, seen);
    }
  }
  seen.delete(value);
}

/** Reject prototype-polluting keys, circular references and deep nesting. */
export function assertSafePayload(value: unknown): void {
  assertSafeValue(value, 0, new Set<unknown>());
}

/** Collect non-body parameters into a query record, rejecting unsafe keys. */
export function buildQuery(params: Params): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = Object.create(null) as Record<string, QueryValue>;
  for (const [key, value] of Object.entries(params)) {
    if (key === "body" || key === "accept" || key === "signal" || key === "headers") continue;
    if (isPollutingKey(key)) {
      throw new SecurityError(`Unsafe query parameter rejected: ${key}`);
    }
    const kind = typeof value;
    if (value !== null && value !== undefined && kind !== "string" && kind !== "number" && kind !== "boolean") {
      throw new SecurityError(`Unsupported query parameter type for ${key}`);
    }
    query[key] = value as QueryValue;
  }
  return query;
}

/** Resolve the number of milliseconds to wait before a retry. */
export function retryDelayMs(headers: Headers, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** Promise-based sleep used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
