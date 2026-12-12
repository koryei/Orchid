/**
 * Hostile-input guards for the Microsoft Custom Vision Training SDK.
 *
 * Every path parameter, query key/value, header and JSON body is validated
 * here before it can reach the network, and credentials are scrubbed from
 * anything that may end up in an error message or a log line.
 */

/** Maximum accepted length of a single path parameter. */
export const MAX_PATH_PARAM_LENGTH = 512;

/** Maximum accepted depth of a JSON request body. */
export const MAX_BODY_DEPTH = 32;

/** Keys that can rewrite an object prototype when merged. */
export const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "prototype"]);

const TOKEN_PATTERNS: readonly RegExp[] = [
  /(Training-Key["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi,
  /\b(Bearer)\s+[A-Za-z0-9._~+/=-]+/gi,
  /\b(api[_-]?key["']?\s*[:=]\s*["']?)[^"'\s,}]+/gi,
];

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Remove credentials from a message before it can reach a log or an MCP tool
 * result.
 */
export function redactSecrets(message: string, secret?: string): string {
  let out = message;
  if (secret && secret.length >= 4) {
    out = out.split(secret).join("[redacted]");
  }
  for (const pattern of TOKEN_PATTERNS) {
    out = out.replace(pattern, "$1[redacted]");
  }
  return out;
}

/** Recursively redacts every string of a response body. */
export function redactValue(value: unknown, secret: string | undefined, depth = 0): unknown {
  if (depth > MAX_BODY_DEPTH) {
    return "[truncated]";
  }
  if (typeof value === "string") {
    return redactSecrets(value, secret);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, secret, depth + 1));
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        continue;
      }
      out[key] = redactValue(item, secret, depth + 1);
    }
    return out;
  }
  return value;
}

/** Rejects header names that are not plain RFC 7230 tokens. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
    throw new Error("Invalid header name");
  }
  const lower = name.toLowerCase();
  if (FORBIDDEN_KEYS.has(lower) || lower === "constructor") {
    throw new Error("Unsafe header name");
  }
  return name;
}

/** Rejects CR, LF and NUL in a header value. */
export function sanitizeHeader(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Reject traversal, encoded separators, double encoding and control characters
 * before a path parameter is interpolated into a URL.
 */
export function sanitizePathParam(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.length > MAX_PATH_PARAM_LENGTH) {
    throw new Error("Path parameter too long");
  }
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(decoded);
    } catch {
      throw new Error("Malformed path parameter encoding");
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }
  if (decoded.includes("..") || /[/\\]/.test(decoded) || /[\u0000-\u001f\u007f]/.test(decoded)) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(value);
}

/** Rejects query parameter names that are not plain identifiers. */
export function sanitizeQueryKey(key: string): string {
  if (!/^[A-Za-z0-9_.-]+$/.test(key)) {
    throw new Error("Unsafe query parameter name");
  }
  if (FORBIDDEN_KEYS.has(key) || key === "constructor") {
    throw new Error("Unsafe query parameter name");
  }
  return key;
}

/** Rejects control characters in a query parameter value. */
export function sanitizeQueryValue(value: string): string {
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Unsafe query parameter value");
  }
  return value;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Parse JSON while dropping keys that could poison a prototype when the result
 * is later merged into another object.
 */
export function parseJsonSafe(text: string): unknown {
  return JSON.parse(text, (key: string, value: unknown) =>
    FORBIDDEN_KEYS.has(key) ? undefined : value
  );
}

/** Parses a response body, rejecting malformed JSON on a successful response. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return parseJsonSafe(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** True when `body` can be handed to fetch without JSON serialisation. */
export function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === "string" ||
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer
  );
}

/**
 * Walk a JSON body and reject prototype-polluting keys or absurd nesting before
 * it is serialised.
 */
export function assertSafeJson(value: unknown, depth = 0): void {
  if (depth > MAX_BODY_DEPTH) {
    throw new Error("Request body nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafeJson(item, depth + 1);
    }
    return;
  }
  if (value && typeof value === "object" && !isRawBody(value)) {
    for (const [key, item] of Object.entries(value)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Unsafe object key in request body");
      }
      assertSafeJson(item, depth + 1);
    }
  }
}
