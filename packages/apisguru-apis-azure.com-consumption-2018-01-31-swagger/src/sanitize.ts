/**
 * Input hardening helpers shared by the SDK client and the MCP server.
 *
 * Every value that ends up in a URL path segment, a query parameter, a header
 * or an error message goes through one of these functions first, so hostile
 * input is refused (by throwing) instead of being forwarded to `fetch`.
 */

/** Maximum accepted length of a single path parameter or query value. */
export const MAX_PARAM_LENGTH = 512;

/** Maximum accepted length of a free-form OData filter expression. */
export const MAX_FILTER_LENGTH = 2_048;

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f]/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DECODE_ROUNDS = 4;

/** Error thrown when hostile input is refused by the SDK or MCP layer. */
export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

function decodeLenient(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Decode a value until it stops changing.
 *
 * A single decode pass is not enough: `%252e%252e` decodes to `%2e%2e` and a
 * downstream server that decodes again sees `..`. Every intermediate form is
 * therefore inspected before the value is accepted.
 */
function decodeFully(value: string): string {
  let current = value;
  for (let round = 0; round < MAX_DECODE_ROUNDS; round += 1) {
    const next = decodeLenient(current);
    if (next === current) {
      return next;
    }
    current = next;
  }
  return current;
}

function hasTraversalSegment(value: string): boolean {
  let candidate = value;
  for (let round = 0; round <= MAX_DECODE_ROUNDS; round += 1) {
    if (candidate.split(/[\\/]/).some((segment) => segment === "." || segment === "..")) {
      return true;
    }
    const next = decodeLenient(candidate);
    if (next === candidate) {
      return false;
    }
    candidate = next;
  }
  return true;
}

/**
 * Validate a single path parameter: non-empty, bounded, no control
 * characters, no traversal segments and no query/fragment separators.
 */
export function sanitizePathSegment(value: string, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new ValidationError(`Missing required path parameter: ${label}`);
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new ValidationError(`Path parameter too long: ${label}`);
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new ValidationError(`Invalid control character in path parameter: ${label}`);
  }
  if (/[\\]/.test(value) || /[?#]/.test(value)) {
    throw new ValidationError(`Invalid character in path parameter: ${label}`);
  }
  const decoded = decodeFully(value);
  if (hasTraversalSegment(value)) {
    throw new ValidationError(`Path traversal blocked in parameter: ${label}`);
  }
  if (decoded.includes("\u0000") || /[\r\n]/.test(decoded)) {
    throw new ValidationError(`Invalid control character in path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

/** Validate a query-string value (no control characters, bounded length). */
export function sanitizeQueryValue(value: string, label: string): string {
  if (value.length > MAX_FILTER_LENGTH) {
    throw new ValidationError(`Query parameter too long: ${label}`);
  }
  if (CONTROL_CHARACTERS.test(value)) {
    throw new ValidationError(`Invalid control character in query parameter: ${label}`);
  }
  return value;
}

/** Validate a header value, refusing CRLF injection. */
export function sanitizeHeaderValue(value: string, name = "header"): string {
  if (CONTROL_CHARACTERS.test(value)) {
    throw new ValidationError(`Invalid CRLF sequence in header value: ${name}`);
  }
  return value;
}

/** Validate a header name. */
export function sanitizeHeaderName(name: string): string {
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new ValidationError("Invalid header name");
  }
  return name;
}

/**
 * Walk a parsed JSON value and refuse prototype-polluting keys.
 * Throws when a forbidden key or an excessively deep payload is found.
 */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > 32) {
    throw new ValidationError("Payload nesting too deep");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new ValidationError("Prototype pollution blocked");
      }
      assertNoPrototypePollution((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/**
 * Reduce an arbitrary error to a safe message: secrets are replaced and the
 * message is truncated so tokens can never leak into logs.
 */
export function redactMessage(message: string, secrets: readonly (string | undefined)[]): string {
  let safe = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      safe = safe.split(secret).join("[REDACTED]");
    }
  }
  safe = safe.replace(/Bearer\s+[^\s,;]+/gi, "Bearer [REDACTED]");
  safe = safe.replace(/[\u0000-\u001f\u007f]/g, " ");
  return safe.length > 300 ? `${safe.slice(0, 300)}[truncated]` : safe;
}
