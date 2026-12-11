/**
 * Hostile-input hardening shared by the SDK client and the MCP server:
 * path-parameter sanitisation, header validation, secret redaction and a
 * bounded JSON parser. Deliberately dependency-free so the SDK bundle
 * stays zero-dependency and small.
 */

/** Longest accepted path/query/header value. */
export const MAX_PARAM_LENGTH = 512;
/** Longest accepted JSON request body. */
export const MAX_BODY_LENGTH = 262_144;
/** Deepest accepted JSON nesting in a request body. */
export const MAX_BODY_DEPTH = 16;
/** Longest accepted string inside a JSON request body. */
export const MAX_BODY_STRING = 65_536;

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]/;
const ENCODED_DOTS = /%2e|%252e/i;
const ENCODED_SLASH = /%2f|%252f|%5c|%255c/i;
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export class UnsafeInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnsafeInputError";
  }
}

function assertSafeString(value: string, label: string): void {
  if (value.length > MAX_PARAM_LENGTH) {
    throw new UnsafeInputError(`${label} is too long`);
  }
  if (CONTROL_CHARS.test(value)) {
    throw new UnsafeInputError(`${label} contains control characters`);
  }
  const lowered = value.toLowerCase();
  if (lowered.includes("__proto__") || lowered.includes("constructor.prototype")) {
    throw new UnsafeInputError(`${label} contains a prototype pollution vector`);
  }
}

/**
 * Validates one path parameter: rejects traversal, encoded separators, scheme
 * injection, prototype pollution keys and control characters, then encodes it.
 */
export function sanitizePathParam(value: string): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new UnsafeInputError("Unsafe path parameter: empty value");
  }
  assertSafeString(raw, "Path parameter");
  if (raw.includes("..") || raw.includes("\\") || ENCODED_DOTS.test(raw)) {
    throw new UnsafeInputError("Unsafe path parameter: path traversal sequence");
  }
  if (ENCODED_SLASH.test(raw)) {
    throw new UnsafeInputError("Unsafe path parameter: encoded path separator");
  }
  if (raw.includes("://") || raw.startsWith("//") || raw.startsWith("?") || raw.includes("#")) {
    throw new UnsafeInputError("Unsafe path parameter: origin override attempt");
  }
  if (raw.includes(":")) {
    throw new UnsafeInputError("Unsafe path parameter: scheme separator");
  }
  return raw
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Substitutes every {name} placeholder of a path template with a sanitised value. */
export function buildPath(template: string, params: Record<string, string>): string {
  const resolved = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === null) {
      throw new UnsafeInputError(`Missing required path parameter: ${key}`);
    }
    return sanitizePathParam(value);
  });
  if (resolved.includes("{") || resolved.includes("}")) {
    throw new UnsafeInputError("Unresolved path parameter placeholder");
  }
  const normalized = resolved.replace(/\/{2,}/g, "/");
  if (!normalized.startsWith("/")) {
    throw new UnsafeInputError("Path must be absolute");
  }
  return normalized;
}

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,128}$/;

/** Validates a header name/value pair against CRLF and injection attacks. */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new UnsafeInputError(`Invalid header name: ${name.slice(0, 32)}`);
  }
  if (/[\r\n\u0000]/.test(value)) {
    throw new UnsafeInputError("Invalid CRLF sequence in header value");
  }
  if (value.length > MAX_PARAM_LENGTH) {
    throw new UnsafeInputError("Header value is too long");
  }
}

/** Validates a query string value (no CRLF, bounded length, no pollution keys). */
export function assertSafeQueryValue(key: string, value: string): void {
  assertSafeString(value, `Query parameter ${key}`);
}

/**
 * Redacts credential material from any text that may reach an error message or log.
 */
export function redactSecrets(text: string, secrets: readonly string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (secret && secret.length >= 4) {
      out = out.split(secret).join("[REDACTED]");
    }
  }
  return out
    .replace(/\b(Bearer|Basic|SharedKey)\s+[A-Za-z0-9._~+/=-]{4,}/gi, "$1 [REDACTED]")
    .replace(
      /(authorization|access[-_]?token|refresh[-_]?token|token|secret|password|api[-_]?key)("?\s*[:=]\s*"?)[^"\s,;&]{4,}/gi,
      "$1$2[REDACTED]"
    )
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{4,}/g, "[REDACTED]");
}

/** Measures the nesting depth of a parsed JSON value without recursion overflow. */
export function measureDepth(value: unknown): number {
  let max = 0;
  const stack: Array<{ node: unknown; depth: number }> = [{ node: value, depth: 1 }];
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    if (current.depth > max) max = current.depth;
    const node = current.node;
    if (Array.isArray(node)) {
      for (const child of node) stack.push({ node: child, depth: current.depth + 1 });
    } else if (node && typeof node === "object") {
      for (const child of Object.values(node as Record<string, unknown>)) {
        stack.push({ node: child, depth: current.depth + 1 });
      }
    }
  }
  return max;
}

export interface SafeJsonOptions {
  maxLength?: number;
  maxDepth?: number;
  maxString?: number;
}

/**
 * Parses a JSON request body with hard size, depth and string-length limits.
 * __proto__ / constructor / prototype keys are rejected before the value is used.
 */
export function parseSafeJson(input: string, options: SafeJsonOptions = {}): unknown {
  const maxLength = options.maxLength ?? MAX_BODY_LENGTH;
  const maxDepth = options.maxDepth ?? MAX_BODY_DEPTH;
  const maxString = options.maxString ?? MAX_BODY_STRING;
  if (input.length > maxLength) {
    throw new UnsafeInputError(`JSON payload exceeds ${maxLength} characters`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(input);
  } catch {
    throw new UnsafeInputError("Malformed JSON payload");
  }
  if (measureDepth(parsed) > maxDepth) {
    throw new UnsafeInputError(`JSON payload nests deeper than ${maxDepth} levels`);
  }
  const stack: unknown[] = [parsed];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node === "string") {
      if (node.length > maxString) {
        throw new UnsafeInputError(`JSON string exceeds ${maxString} characters`);
      }
    } else if (Array.isArray(node)) {
      for (const child of node) stack.push(child);
    } else if (node && typeof node === "object") {
      for (const [key, child] of Object.entries(node as Record<string, unknown>)) {
        if (POLLUTION_KEYS.has(key)) {
          throw new UnsafeInputError(`JSON payload contains forbidden key: ${key}`);
        }
        stack.push(child);
      }
    }
  }
  return parsed;
}
