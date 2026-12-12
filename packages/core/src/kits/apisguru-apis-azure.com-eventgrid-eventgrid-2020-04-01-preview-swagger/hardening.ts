/**
 * Hardening primitives shared by the Event Grid SDK and its MCP server:
 * header/path sanitizers, prototype-pollution and size guards for request
 * bodies, and secret redaction for error text.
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

/** HTTP statuses that are retried with backoff. */
export const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

/** Path parameter that carries a multi-segment Azure resource scope. */
export const SCOPE_PARAM = "scope";

/** Matches one `{name}` placeholder of a path template. */
export const PLACEHOLDER = /\{([^}]+)\}/g;

/** Keys that can mutate an object's prototype when merged or assigned. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted for a request body. */
export const MAX_BODY_DEPTH = 32;

/** Maximum number of values accepted for a request body. */
export const MAX_BODY_NODES = 10_000;

/** Maximum serialized request body size in characters. */
export const MAX_BODY_BYTES = 4 * 1024 * 1024;

/** RFC 7230 token characters allowed in a header name. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** C0/C1 control characters, including CR and LF. */
export const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;

/** Percent-encoded separators, dots and NULs used to smuggle traversal. */
const ENCODED_UNSAFE = /%(?:2e|2f|5c|00)/i;

/** Raised for untrusted input that fails validation; never retried. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** True when `key` could pollute an object prototype. */
export function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key);
}

/**
 * Rejects prototype-pollution keys plus bodies that are too deep or too large
 * to serialize safely (denial-of-service guard). Traversal is iterative so a
 * hostile body can never overflow the call stack.
 */
export function assertSafePayload(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      throw new Error("Request body exceeds the maximum node count");
    }
    if (entry.depth > MAX_BODY_DEPTH) {
      throw new Error("Request body exceeds the maximum nesting depth");
    }
    const node = entry.node;
    if (node === null || typeof node !== "object") {
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: entry.depth + 1 });
      }
      continue;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (isForbiddenKey(key)) {
        throw new Error(`Unsafe request body key: ${key}`);
      }
      stack.push({ node: record[key], depth: entry.depth + 1 });
    }
  }
}

/** Rejects a header name outside the RFC 7230 token grammar. */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new ValidationError("Invalid header name");
  }
  return name;
}

/** Rejects CRLF and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new ValidationError("Invalid CRLF sequence in header value");
  }
  return value;
}

function assertSafeSegment(raw: string, label: string): void {
  if (raw.length === 0) {
    throw new Error(`Empty ${label} parameter`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Unsafe ${label} parameter: control characters`);
  }
  if (ENCODED_UNSAFE.test(raw)) {
    throw new Error(`Unsafe ${label} parameter: encoded separator`);
  }
}

/** Validates and percent-encodes a single-segment path parameter. */
export function sanitizePathParam(value: string | number | boolean): string {
  const raw = String(value);
  assertSafeSegment(raw, "path");
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error("Unsafe path parameter");
  }
  return encodeURIComponent(raw);
}

/** Validates a multi-segment resource scope, keeping its separators intact. */
export function sanitizeScopeParam(value: string | number | boolean): string {
  const raw = String(value).replace(/^\/+/, "").replace(/\/+$/, "");
  assertSafeSegment(raw, "scope");
  if (raw.includes("..") || raw.includes("\\") || /[?#]/.test(raw)) {
    throw new Error("Unsafe scope parameter");
  }
  return raw;
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/\b(Bearer|Basic|SharedAccessKey)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [redacted]"],
  [/\b(key|token|secret|sig|signature|password|authorization|access_token)=([^&\s"']+)/gi, "$1=[redacted]"],
  [/\bAccountKey=[A-Za-z0-9+/=]{8,}/gi, "AccountKey=[redacted]"],
];

/** Removes credentials and bearer tokens from text before it is surfaced. */
export function redactSecrets(text: string): string {
  let out = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    out = out.replace(pattern, replacement);
  }
  return out;
}

/** Copies a failure into a redacted error, preserving status and body. */
export function safeError(error: unknown): Error {
  const raw = error instanceof Error ? error : new Error(String(error));
  const message = redactSecrets(raw.message);
  if (error instanceof ApiError) {
    return new ApiError(message, error.status, error.body);
  }
  const out = new Error(message);
  out.name = raw.name;
  return out;
}

/** Promise-based delay used between retry attempts. */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Parses a response body, rejecting malformed JSON on a successful reply. */
export function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** `Operations_List` -> `operationsList` (the public SDK method name). */
export function methodName(operationId: string): string {
  return operationId
    .replace(/_(\w)/g, (_match, char: string) => char.toUpperCase())
    .replace(/^./, (char) => char.toLowerCase());
}
