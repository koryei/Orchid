/**
 * Hostile-input defence layer shared by the SDK client and the MCP server.
 *
 * Every helper here is pure and dependency-free so it can be tree-shaken into
 * the gzipped SDK bundle without pulling in extra runtime code.
 */

/** Object keys that could reach a prototype when merged into plain objects. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Maximum nesting depth accepted by an MCP tool handler. */
export const MAX_INPUT_DEPTH = 24;

/** Maximum cumulative payload size (characters plus entries) accepted by MCP. */
export const MAX_INPUT_SIZE = 262_144;

/** Maximum length of a single string accepted by MCP. */
export const MAX_STRING_LENGTH = 8_192;

/** Maximum accepted length of a bearer token. */
export const MAX_TOKEN_LENGTH = 16_384;

const HEADER_NAME_PATTERN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const CRLF_PATTERN = /[\r\n]/;
const CONTROL_PATTERN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const BEARER_PATTERN = /Bearer\s+[^\s"',;]+/gi;
const WHITESPACE_PATTERN = /\s/;

/** Raised when caller-controlled input could escape its intended context. */
export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

/** Validate an HTTP header field name (RFC 7230 token). */
export function sanitizeHeaderName(name: string): string {
  if (!HEADER_NAME_PATTERN.test(name)) {
    throw new UnsafeInputError("Invalid header name");
  }
  return name;
}

/** Reject CRLF injection and other control characters in a header value. */
export function sanitizeHeaderValue(value: string): string {
  if (CRLF_PATTERN.test(value)) {
    throw new UnsafeInputError("Invalid CRLF sequence in header value");
  }
  if (CONTROL_PATTERN.test(value)) {
    throw new UnsafeInputError("Invalid control character in header value");
  }
  return value;
}

/** Reject malformed, oversized or whitespace-bearing bearer tokens. */
export function assertSafeToken(token: string): string {
  if (
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH ||
    WHITESPACE_PATTERN.test(token) ||
    CONTROL_PATTERN.test(token)
  ) {
    throw new UnsafeInputError("Invalid access token format");
  }
  return token;
}

/**
 * Reject traversal payloads in a path parameter, including encoded and
 * double-encoded variants (`%2e%2e`, `%252e%252e%252f`, ...).
 *
 * Returns the fully encoded value that is safe to interpolate into a path.
 */
export function assertSafePathParam(value: string): string {
  let current = value;
  for (let round = 0; round < 4; round += 1) {
    if (
      current.includes("..") ||
      current.includes("/") ||
      current.includes("\\") ||
      CRLF_PATTERN.test(current) ||
      CONTROL_PATTERN.test(current)
    ) {
      throw new UnsafeInputError(`Unsafe path parameter: ${value}`);
    }
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      return encodeURIComponent(value);
    }
    if (decoded === current) {
      return encodeURIComponent(value);
    }
    current = decoded;
  }
  throw new UnsafeInputError(`Unsafe path parameter: ${value}`);
}

/** Reject base URLs that could redirect traffic to an attacker-controlled origin. */
export function assertSafeBaseUrl(base: URL): URL {
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new UnsafeInputError(`Unsupported protocol: ${base.protocol}`);
  }
  if (base.username !== "" || base.password !== "") {
    throw new UnsafeInputError("Base URL must not embed credentials");
  }
  if (base.search !== "" || base.hash !== "") {
    throw new UnsafeInputError("Base URL must not contain a query or fragment");
  }
  if (CRLF_PATTERN.test(base.href) || CONTROL_PATTERN.test(base.href)) {
    throw new UnsafeInputError("Base URL contains control characters");
  }
  return base;
}

/** Reject path templates that could smuggle an absolute or protocol-relative URL. */
export function assertSafePathTemplate(template: string): string {
  if (
    template.includes("://") ||
    template.startsWith("//") ||
    template.includes("\\") ||
    CRLF_PATTERN.test(template) ||
    CONTROL_PATTERN.test(template)
  ) {
    throw new UnsafeInputError("Unsafe path template");
  }
  return template;
}

/** Result of a prototype-safe JSON parse. */
export type SafeJsonResult =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false };

/**
 * Parse JSON while dropping `__proto__`, `constructor` and `prototype` keys so a
 * hostile upstream payload can never reach `Object.prototype`.
 */
export function parseJsonSafely(text: string): SafeJsonResult {
  try {
    const value = JSON.parse(text, (key: string, parsed: unknown) =>
      FORBIDDEN_KEYS.has(key) ? undefined : parsed
    );
    return { ok: true, value };
  } catch {
    return { ok: false };
  }
}

/** Remove a secret and any bearer credential from free-form text. */
export function redactSecret(text: string, secret: string | undefined): string {
  let out = text;
  if (secret !== undefined && secret.length > 0) {
    out = out.split(secret).join("[redacted]");
  }
  return out.replace(BEARER_PATTERN, "Bearer [redacted]");
}

/**
 * Return an error whose message carries no credential material.
 *
 * The original error object is preserved when nothing needed redacting so
 * callers keep their `AbortError`/`TypeError` identity.
 */
export function redactError(error: unknown, secret: string | undefined): unknown {
  if (!(error instanceof Error)) {
    return error;
  }
  const message = redactSecret(error.message, secret);
  if (message === error.message) {
    return error;
  }
  const clone = new Error(message);
  clone.name = error.name;
  return clone;
}

/** Sanitize an error before it is returned to an MCP client. */
export function sanitizeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "Unknown error";
  return redactSecret(raw, undefined);
}

interface SizeBudget {
  size: number;
}

function walkInput(value: unknown, depth: number, budget: SizeBudget): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new UnsafeInputError("Input nesting depth exceeded");
  }
  if (value === null || value === undefined) {
    return;
  }
  const kind = typeof value;
  if (kind === "string") {
    const text = value as string;
    budget.size += text.length;
    if (text.length > MAX_STRING_LENGTH) {
      throw new UnsafeInputError("Input string length exceeded");
    }
  } else if (kind === "number") {
    budget.size += 8;
    if (!Number.isFinite(value as number)) {
      throw new UnsafeInputError("Non-finite numeric input");
    }
  } else if (kind === "boolean") {
    budget.size += 1;
  } else if (Array.isArray(value)) {
    budget.size += value.length;
    for (const item of value) {
      walkInput(item, depth + 1, budget);
    }
  } else if (kind === "object") {
    const record = value as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new UnsafeInputError(`Forbidden input key: ${key}`);
      }
      budget.size += key.length;
      walkInput(record[key], depth + 1, budget);
    }
  } else {
    throw new UnsafeInputError("Unsupported input type");
  }
  if (budget.size > MAX_INPUT_SIZE) {
    throw new UnsafeInputError("Input size exceeded");
  }
}

/**
 * Reject prototype-polluting keys, pathological nesting and oversized payloads
 * before they ever reach a Zod schema.
 */
export function inspectToolInput(input: unknown): void {
  walkInput(input, 0, { size: 0 });
}
